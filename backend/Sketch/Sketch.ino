#include <WiFi.h>
#include <ArduinoOTA.h>

const char* ssid = "OC LA NET KEKUTHA?";
const char* password = "11111111";

// RGB LED 1
const int LED1_R_PIN = 2;
const int LED1_G_PIN = 4;
const int LED1_B_PIN = 5;

// RGB LED 2
const int LED2_R_PIN = 12;
const int LED2_G_PIN = 13;
const int LED2_B_PIN = 14;

// RGB LED 3
const int LED3_R_PIN = 25;
const int LED3_G_PIN = 26;
const int LED3_B_PIN = 27;

// DC Motor via L298N
const int ENA_PIN = 23;
const int IN1_PIN = 18;
const int IN2_PIN = 19;

// PWM Channels
const int LED1_R_CHANNEL = 0;
const int LED1_G_CHANNEL = 1;
const int LED1_B_CHANNEL = 2;
const int LED2_R_CHANNEL = 3;
const int LED2_G_CHANNEL = 4;
const int LED2_B_CHANNEL = 5;
const int LED3_R_CHANNEL = 6;
const int LED3_G_CHANNEL = 7;
const int LED3_B_CHANNEL = 8;
const int ENA_CHANNEL = 9;

// Global state variables for rainbow pattern
unsigned long lastRainbowUpdate = 0;
const unsigned long RAINBOW_UPDATE_INTERVAL = 50; // milliseconds
int hue = 0;

void setLedColor(int rPin, int gPin, int bPin, int rChannel, int gChannel, int bChannel, int h) {
  int r, g, b;
  int i = h / 60;
  int f = h % 60;
  int p = 0;
  int q = 255 - (255 * f) / 60;
  int t = (255 * f) / 60;

  switch (i) {
    case 0: r = 255; g = t; b = p; break;
    case 1: r = q; g = 255; b = p; break;
    case 2: r = p; g = 255; b = t; break;
    case 3: r = p; g = q; b = 255; break;
    case 4: r = t; g = p; b = 255; break;
    case 5: r = 255; g = p; b = q; break;
    default: r = 0; g = 0; b = 0; break;
  }

  ledcWrite(rChannel, r);
  ledcWrite(gChannel, g);
  ledcWrite(bChannel, b);
}

void setup() {
  Serial.begin(115200);

  // Configure PWM for LEDs
  ledcSetup(LED1_R_CHANNEL, 5000, 8);
  ledcAttachPin(LED1_R_PIN, LED1_R_CHANNEL);
  ledcSetup(LED1_G_CHANNEL, 5000, 8);
  ledcAttachPin(LED1_G_PIN, LED1_G_CHANNEL);
  ledcSetup(LED1_B_CHANNEL, 5000, 8);
  ledcAttachPin(LED1_B_PIN, LED1_B_CHANNEL);

  ledcSetup(LED2_R_CHANNEL, 5000, 8);
  ledcAttachPin(LED2_R_PIN, LED2_R_CHANNEL);
  ledcSetup(LED2_G_CHANNEL, 5000, 8);
  ledcAttachPin(LED2_G_PIN, LED2_G_CHANNEL);
  ledcSetup(LED2_B_CHANNEL, 5000, 8);
  ledcAttachPin(LED2_B_PIN, LED2_B_CHANNEL);

  ledcSetup(LED3_R_CHANNEL, 5000, 8);
  ledcAttachPin(LED3_R_PIN, LED3_R_CHANNEL);
  ledcSetup(LED3_G_CHANNEL, 5000, 8);
  ledcAttachPin(LED3_G_PIN, LED3_G_CHANNEL);
  ledcSetup(LED3_B_CHANNEL, 5000, 8);
  ledcAttachPin(LED3_B_PIN, LED3_B_CHANNEL);

  // Configure motor control pins
  pinMode(IN1_PIN, OUTPUT);
  pinMode(IN2_PIN, OUTPUT);
  ledcSetup(ENA_CHANNEL, 5000, 8);
  ledcAttachPin(ENA_PIN, ENA_CHANNEL);

  // Stop motor initially
  digitalWrite(IN1_PIN, LOW);
  digitalWrite(IN2_PIN, LOW);
  ledcWrite(ENA_CHANNEL, 0);

  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid, password);
  while (WiFi.waitForConnectResult() != WL_CONNECTED) {
    Serial.println("Connection Failed! Rebooting...");
    delay(5000);
    ESP.restart();
  }

  ArduinoOTA.onStart([]() {
    String type;
    if (ArduinoOTA.getCommand() == U_FLASH) {
      type = "sketch";
    } else { // U_SPIFFS
      type = "filesystem";
    }
    Serial.println("Start updating " + type);
  });
  ArduinoOTA.onEnd([]() {
    Serial.println("\nEnd");
  });
  ArduinoOTA.onProgress([](unsigned int progress, unsigned int total) {
    Serial.printf("Progress: %u%%\r", (progress / (total / 100)));
  });
  ArduinoOTA.onError([](ota_error_t error) {
    Serial.printf("Error[%u]: ", error);
    if (error == OTA_AUTH_ERROR) Serial.println("Auth Failed");
    else if (error == OTA_BEGIN_ERROR) Serial.println("Begin Failed");
    else if (error == OTA_CONNECT_ERROR) Serial.println("Connect Failed");
    else if (error == OTA_RECEIVE_ERROR) Serial.println("Receive Failed");
    else if (error == OTA_END_ERROR) Serial.println("End Failed");
  });
  ArduinoOTA.begin();

  Serial.println("Ready");
  Serial.print("IP address: ");
  Serial.println(WiFi.localIP());
}

void loop() {
  ArduinoOTA.handle();

  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("WiFi Disconnected. Attempting to reconnect...");
    WiFi.begin(ssid, password);
    // No delay here, loop will continue and check status again
  }

  if (millis() - lastRainbowUpdate >= RAINBOW_UPDATE_INTERVAL) {
    lastRainbowUpdate = millis();

    setLedColor(LED1_R_PIN, LED1_G_PIN, LED1_B_PIN, LED1_R_CHANNEL, LED1_G_CHANNEL, LED1_B_CHANNEL, hue);
    setLedColor(LED2_R_PIN, LED2_G_PIN, LED2_B_PIN, LED2_R_CHANNEL, LED2_G_CHANNEL, LED2_B_CHANNEL, (hue + 120) % 360);
    setLedColor(LED3_R_PIN, LED3_G_PIN, LED3_B_PIN, LED3_R_CHANNEL, LED3_G_CHANNEL, LED3_B_CHANNEL, (hue + 240) % 360);

    hue = (hue + 1) % 360;
  }
}