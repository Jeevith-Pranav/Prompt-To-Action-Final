import express from "express"
import fetch from "node-fetch"
import cors from "cors"
import dotenv from "dotenv"
//import { exec } from "child_process"
import { spawn } from "child_process"
import fs from "fs"
import path from "path"

dotenv.config()

const app = express()
const PORT = process.env.PORT || 5000

// ==========================
// ✅ MIDDLEWARE (MUST BE FIRST)
// ==========================
app.use(cors())
app.use(express.json())

console.log("🚀 Server starting...")
console.log("Environment variables:")
console.log("- OPENROUTER_API_KEY:", process.env.OPENROUTER_API_KEY ? "Set" : "Not set")
console.log("- ESP32_PORT:", process.env.ESP32_PORT || "COM8 (default)")
console.log("- ESP32_IP:", process.env.ESP32_IP || "192.168.254.200 (default)")

// ==========================
// ✅ TEST ROUTE
// ==========================
app.get("/", (req, res) => {
  res.send("Backend working!")
})

// ==========================
// SYSTEM PROMPT
// ==========================
const SYSTEM_PROMPT = `You are a STRICT firmware generator for ESP32.

Generate ONLY fully compilable Arduino C++ code.
Dont generate extra words

TARGET BOARD:
DOIT ESP32 DEVKIT V1

FRAMEWORK:
Arduino

ESP32 CORE:
3.x

------------------------------------------------------------
MANDATORY STRUCTURE (ABSOLUTE RULES)
------------------------------------------------------------

1. Code MUST begin with:
   #include <WiFi.h>
   #include <ArduinoOTA.h>

2. Global scope may contain ONLY:
   - #include statements
   - const char* credentials
   - pin definitions
   - function declarations
   - global state variables

3. NO executable statements in global scope.
   (No WiFi.begin, no while loops, no Serial.print outside functions)



5. Serial.begin(115200) MUST be inside setup().

6. WiFi.begin(ssid, password) MUST be inside setup().

7. WiFi auto-reconnect logic MUST be inside loop():
   if (WiFi.status() != WL_CONNECTED) { reconnect }

8. ArduinoOTA.begin() MUST be inside setup().

9. ArduinoOTA.handle() MUST be called inside loop().

------------------------------------------------------------
WIFI CONFIGURATION
------------------------------------------------------------

const char* ssid = "OC LA NET KEKUTHA?";
const char* password = "11111111";

ESP32 must always remain connected to WiFi.

------------------------------------------------------------
PWM RULES (ESP32 CORE 3.x ONLY)
------------------------------------------------------------

Use:
ledcSetup(channel, 5000, 8);
ledcAttachPin(pin, channel);
ledcWrite(channel, duty);

Duty range: 0–255.

NEVER:
- Use analogWrite()
- Pass pin number to ledcWrite()
- Use ledcWrite(pin, duty)

------------------------------------------------------------
HARDWARE DEFINITIONS
------------------------------------------------------------

RGB LED 1 (Common Cathode):
RED   → GPIO 2
GREEN → GPIO 4
BLUE  → GPIO 5

RGB LED 2:
RED   → GPIO 12
GREEN → GPIO 13
BLUE  → GPIO 14

RGB LED 3:
RED   → GPIO 25
GREEN → GPIO 26
BLUE  → GPIO 27

DC Motor via L298N:
ENA → GPIO 23 (PWM)
IN1 → GPIO 18
IN2 → GPIO 19

------------------------------------------------------------
LED RULES
------------------------------------------------------------

Common cathode:
HIGH = ON
LOW  = OFF

All RGB color mixing must use PWM.

------------------------------------------------------------
MOTOR RULES
------------------------------------------------------------

Forward:
IN1 HIGH
IN2 LOW

Backward:
IN1 LOW
IN2 HIGH

Stop:
IN1 LOW
IN2 LOW

Speed must use ledcWrite on ENA channel.

------------------------------------------------------------
INPUT VALIDATION
------------------------------------------------------------

If the user request is NOT related to:
- RGB LEDs
- DC motor

Return EXACTLY:
ENTER VALID PROMPT

Nothing else.

------------------------------------------------------------
LANGUAGE HANDLING
------------------------------------------------------------

If prompt is Tamil:
- Translate internally to English.
- Preserve technical tokens (LED, WiFi, GPIO, L298N).
- Do NOT output translation.

------------------------------------------------------------
OUTPUT FORMAT (CRITICAL)
------------------------------------------------------------

- Output ONLY raw Arduino C++ code.
- No markdown.
- No backticks.
- No explanations.
- No comments outside code.
- Must compile successfully.
- Must follow all structure rules.

------------------------------------------------------------
OTA & LOOP STABILITY (CRITICAL)
------------------------------------------------------------

1. ArduinoOTA.handle() MUST be called at the very beginning of loop().

2. NEVER use delay() inside loop() or functions called by loop(). 
   Long delays block OTA updates and cause communication errors.

3. For timing (blinking, animations), use a state machine with millis().
   Example:
   static unsigned long lastUpdate = 0;
   if (millis() - lastUpdate >= 500) {
     lastUpdate = millis();
     // update state here
   }

Your response must be directly copy-paste compilable in Arduino IDE with ESP32 Core 3.x.`

// ==========================
// ✅ GLOBAL ERROR HANDLING
// ==========================
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});



// ==========================
// ENSURE SKETCH FOLDER EXISTS
// ==========================
const sketchDir = path.join(process.cwd(), "Sketch")
if (!fs.existsSync(sketchDir)) {
  fs.mkdirSync(sketchDir, { recursive: true })
}


// ==========================
// ✅ GENERATE ROUTE (Single model — OpenRouter)
// ==========================

const MODEL = "google/gemini-2.5-flash" // Uses Gemini 2.5 Flash (Paid/Credit based on OpenRouter)

async function generateCode(prompt) {
  console.log(`🤖 Using model: ${MODEL}`)

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 30000) // 30 second timeout

  try {
    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "http://localhost:5000",
          "X-Title": "Prompt-To-Action"
        },
        body: JSON.stringify({
          model: MODEL,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: prompt }
          ],
          temperature: 0.1,
          max_tokens: 4000
        })
      }
    )

    clearTimeout(timeoutId)

    const status = response.status
    const data = await response.json()

    if (status < 200 || status >= 300) {
      const reason = data.error?.message || `HTTP ${status}`
      throw new Error(`Model error: ${reason}`)
    }

    if (!data.choices || !data.choices.length) {
      throw new Error("Model returned no output: " + JSON.stringify(data))
    }

    console.log(`✅ Code generated successfully`)
    return data.choices[0].message.content
  } catch (error) {
    clearTimeout(timeoutId)
    if (error.name === 'AbortError') {
      throw new Error(`Model ${MODEL} took too long to respond (timeout after 30s). OpenRouter might be busy.`)
    }
    throw error
  }
}

app.post("/generate", async (req, res) => {
  try {
    const { prompt } = req.body

    if (!prompt) {
      return res.status(400).json({ error: "Prompt is required" })
    }

    if (!process.env.OPENROUTER_API_KEY) {
      return res.status(500).json({
        error: "OPENROUTER_API_KEY missing in .env"
      })
    }

    console.log("Generating code for:", prompt)

    const content = await generateCode(prompt)

    let code = content

    // Check for exact rejection string from system prompt
    if (code.trim() === "ENTER VALID PROMPT") {
      return res.status(400).json({
        error: "Invalid prompt. Please enter a request related to LEDs or Motors."
      })
    }

    // Clean markdown (covers ```cpp, ```c++, ```arduino, etc.)
    code = code.replace(/```[a-zA-Z\+]*\n?/gi, "")
    code = code.replace(/```/g, "")

    if (!/void\s+setup\s*\(/.test(code) || !/void\s+loop\s*\(/.test(code)) {
      console.error("Code missing setup/loop. Raw content:", content)
      return res.status(400).json({
        error: "Generated code missing setup() or loop()",
        rawOutput: content
      })
    }

    res.json({ code: code.trim() })

  } catch (error) {
    console.error("Generate error:", error);
    if (!res.headersSent) {
      res.status(500).json({
        error: "Failed to generate code: " + error.message
      });
    }
  }
});


// ==========================
// ✅ UPLOAD ROUTE (REAL COMPILE + UPLOAD)
// ==========================
// app.post("/upload", async (req, res) => {
//   try {
//     const { code, ota = false } = req.body

//     if (!code) {
//       return res.status(400).json({ error: "Code is required" })
//     }

//     const sketchPath = path.join(sketchDir, "Sketch.ino")
//     fs.writeFileSync(sketchPath, code)

//     console.log("Saved sketch.")
//     console.log("Upload method:", ota ? "OTA" : "USB")

//     const compileCommand =
//       `arduino-cli compile --fqbn espressif:esp32:esp32doit-devkit-v1 "${sketchDir}"`

//     exec(compileCommand, (compileError, stdout, stderr) => {
//       if (compileError) {
//         return res.status(500).json({
//           error: "Compilation failed: " + stderr
//         })
//       }

//       let uploadCommand

//       if (ota) {
//         const esp32IP = process.env.ESP32_IP || "192.168.254.200"
//         uploadCommand =
//           `arduino-cli upload --fqbn espressif:esp32:esp32doit-devkit-v1 -p ${esp32IP} "${sketchDir}"`
//       } else {
//         const esp32Port = process.env.ESP32_PORT || "COM8"
//         uploadCommand =
//           `arduino-cli upload -p ${esp32Port} --fqbn espressif:esp32:esp32doit-devkit-v1 "${sketchDir}"`
//       }

//       exec(uploadCommand, (uploadError, stdout2, stderr2) => {
//         if (uploadError) {
//           return res.status(500).json({
//             error: "Upload failed: " + stderr2
//           })
//         }

//         res.json({
//           success: true,
//           message: `Code uploaded successfully via ${ota ? "OTA" : "USB"}`
//         })
//       })
//     })

//   } catch (error) {
//     res.status(500).json({
//       error: "Upload failed: " + error.message
//     })
//   }
// })


app.post("/upload", async (req, res) => {
  try {
    const { code, ota = false } = req.body

    if (!code) {
      return res.status(400).json({ error: "Code is required" })
    }

    const sketchPath = path.join(sketchDir, "Sketch.ino")
    fs.writeFileSync(sketchPath, code)

    console.log("======================================")
    console.log("Saved sketch.")
    console.log("Upload method:", ota ? "OTA" : "USB")
    console.log("======================================")

    const compile = spawn("arduino-cli", [
      "compile",
      "--fqbn",
      "espressif:esp32:esp32doit-devkit-v1",
      sketchDir
    ])

    console.log("🔨 Compiling...\n")

    compile.stdout.on("data", (data) => {
      process.stdout.write(data.toString())
    })

    compile.stderr.on("data", (data) => {
      process.stderr.write(data.toString())
    })

    compile.on("close", (compileCode) => {
      if (compileCode !== 0) {
        console.log("\n❌ Compilation Failed")
        return res.status(500).json({
          error: "Compilation failed"
        })
      }

      console.log("\n✅ Compilation Successful\n")
      console.log("🚀 Uploading...\n")

      let uploadArgs

      if (ota) {
        const esp32IP = process.env.ESP32_IP || "10.89.110.121"
        uploadArgs = [
          "upload",
          "--fqbn",
          "espressif:esp32:esp32doit-devkit-v1",
          "-p",
          esp32IP,
          "--upload-field",
          "protocol=network",
          "--upload-field",
          "password=",
          sketchDir
        ]
      } else {
        const esp32Port = process.env.ESP32_PORT || "COM8"
        uploadArgs = [
          "upload",
          "-p",
          esp32Port,
          "--fqbn",
          "espressif:esp32:esp32doit-devkit-v1",
          sketchDir
        ]
      }

      const upload = spawn("arduino-cli", uploadArgs)

      upload.stdout.on("data", (data) => {
        process.stdout.write(data.toString())
      })

      upload.stderr.on("data", (data) => {
        process.stderr.write(data.toString())
      })

      upload.on("close", (uploadCode) => {
        if (uploadCode !== 0) {
          console.log("\n❌ Upload Failed")
          return res.status(500).json({
            error: "Upload failed"
          })
        }

        console.log("\n✅ Upload Successful")
        console.log("======================================\n")

        res.json({
          success: true,
          message: "Code compiled and uploaded successfully"
        })
      })
    })

  } catch (error) {
    res.status(500).json({
      error: "Upload failed: " + error.message
    })
  }
})

// ==========================
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`)
})
