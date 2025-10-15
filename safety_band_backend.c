#include <Wire.h>
#include "MAX30100_PulseOximeter.h"
#include "DHT.h"
#include <ESP8266WiFi.h>
#include <ESP8266WebServer.h>

// -------------------- WiFi CONFIG --------------------
const char* ssid = "Sahara";
const char* password = "ninety999";

// -------------------- DHT11 CONFIG --------------------
#define DHTPIN 12 // GPIO12 = D6
#define DHTTYPE DHT11
DHT dht(DHTPIN, DHTTYPE);

// -------------------- FLAME SENSOR CONFIG --------------------
#define FLAME_PIN 13 // GPIO13 = D7

// -------------------- CO SENSOR CONFIG (Analog Output) --------------------
#define CO_ANALOG_PIN A0

// -------------------- BUZZER ALERT CONFIG --------------------
#define ALERT_BUZZER 14 // GPIO14 = D5

// -------------------- ALERT LED CONFIG --------------------
#define ALERT_LED 16 // GPIO16 = D0

// -------------------- MAX30100 CONFIG --------------------
PulseOximeter pox;
uint32_t tsLastReport = 0;

// -------------------- Web Server --------------------
ESP8266WebServer server(80);

// -------------------- Alert States --------------------
bool buzzerActive = false;
unsigned long buzzerStartTime = 0;
unsigned long lastBeepToggle = 0;
bool buzzerState = false;

void handleRoot() {
  float temperature = dht.readTemperature();
  float humidity = dht.readHumidity();
  int flameValue = digitalRead(FLAME_PIN);
  int coAnalog = analogRead(CO_ANALOG_PIN);
  float heartRate = pox.getHeartRate();
  float spo2 = pox.getSpO2();

  String html = "<!DOCTYPE html><html><head><meta http-equiv='refresh' content='2'>";
  html += "<title>NodeMCU Sensor Dashboard</title>";
  html += "<style>";
  html += "body{font-family:Arial;background:#f2f2f2;color:#333;text-align:center;}";
  html += "h1{color:#0073e6;} .card{background:white;display:inline-block;padding:20px;margin:15px;border-radius:15px;box-shadow:0px 0px 10px rgba(0,0,0,0.1);} .alert{color:red;font-weight:bold;}";
  html += ".sos{font-size:24px;color:white;background:red;padding:10px 20px;border-radius:10px;display:inline-block;margin-bottom:20px;}";
  html += "</style></head><body>";
  html += "<h1>NodeMCU Sensor Dashboard</h1>";

  // Show alert banner
  bool alertActive = (flameValue == LOW || heartRate == 0 || coAnalog > 400);
  if (alertActive) {
    html += "<div class='sos'>ALERT ACTIVE!</div>";
  }

  html += "<div class='card'><h3>Heart Rate</h3><p";
  if (heartRate!=0) html += " class='alert'>Abnormal Heart rate!";
  else html += ">" + String(heartRate) + " bpm";
  html += "</p></div>";

  html += "<div class='card'><h3>SpO2</h3><p>" + String(spo2) + " %</p></div>";
  html += "<div class='card'><h3>Temperature</h3><p>" + String(temperature) + "°C</p></div>";
  html += "<div class='card'><h3>Humidity</h3><p>" + String(humidity) + " %</p></div>";

  html += "<div class='card'><h3>Flame</h3><p";
  if (flameValue == LOW) html += " class='alert'>Flame Detected!";
  else html += ">No Flame";
  html += "</p></div>";

  html += "<div class='card'><h3>CO Level</h3><p>" + String(coAnalog) + "</p>";
  if (coAnalog > 500) html += "<p class='alert'>High CO Level!</p></div>";
  else html += "<p>Normal Air</p></div>";

  html += "</body></html>";
  server.send(200, "text/html", html);
}

void setup() {
  Serial.begin(9600);
  Serial.println("Initializing sensors and WiFi...");

  Wire.begin(4, 5); // SDA-> GPIO4 = D2, SCL-> GPIO5 = D1
  dht.begin();
  pinMode(FLAME_PIN, INPUT);
  pinMode(ALERT_BUZZER, OUTPUT);
  pinMode(ALERT_LED, OUTPUT);

  digitalWrite(ALERT_BUZZER, HIGH); // Buzzer off
  digitalWrite(ALERT_LED, HIGH);     // LED off

  if (!pox.begin()) {
    Serial.println("FAILED to initialize MAX30100. Check connections!");
    while (1);
  }
  pox.setIRLedCurrent(MAX30100_LED_CURR_7_6MA);

  // Connect to WiFi
  Serial.print("Connecting to WiFi");
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nConnected!");
  Serial.print("IP Address: ");
  Serial.println(WiFi.localIP());

  // Start Web Server
  server.on("/", handleRoot);
  server.begin();
  Serial.println("Web server started.");
}

void loop() {
  pox.update();
  server.handleClient();
  delay(10); // Increased delay to reduce load

  float temperature = dht.readTemperature();
  float humidity = dht.readHumidity();
  int flameValue = digitalRead(FLAME_PIN);
  int coAnalog = analogRead(CO_ANALOG_PIN);
  float heartRate = pox.getHeartRate();
  float spo2 = pox.getSpO2();

  // -------------------- ALERT CONDITIONS --------------------
  bool triggerAlert = false;

  if (flameValue == LOW) {
    Serial.println("Flame detected!");
    triggerAlert = true;
    handleRoot();
    server.handleClient();
  } else if (heartRate != 0) { //heart rate below 60 and above 120 is considered medically unsafe
    Serial.println("Abnormal Heart rate!");
    triggerAlert = true;
    server.handleClient();
  } else if (coAnalog > 500) { //MQ-7 flying fish sensor gives ppm readings, normal levels in cities are from 400-600
    Serial.println("High CO level detected!");
    triggerAlert = true;
    server.handleClient();
  }

  // -------------------- Handle buzzer & LED --------------------
  if (triggerAlert && !buzzerActive) {
    buzzerActive = true;
    buzzerStartTime = millis();
    lastBeepToggle = 0;
  }

  if (buzzerActive) {
    unsigned long currentTime = millis();
    if (currentTime - lastBeepToggle >= 150) {
      buzzerState = !buzzerState;
      digitalWrite(ALERT_BUZZER, buzzerState ? LOW : HIGH);
      digitalWrite(ALERT_LED, buzzerState ? HIGH : LOW);  // LED flashes opposite to buzzer
      lastBeepToggle = currentTime;
    }
    if (currentTime - buzzerStartTime >= 5000) {
      buzzerActive = false;
      digitalWrite(ALERT_BUZZER, HIGH);
      digitalWrite(ALERT_LED, HIGH);
      Serial.println("Alert finished.");
    }
  }

  // -------------------- Serial monitoring --------------------
  if (millis() - tsLastReport > 1000) {
    Serial.print("Heart Rate: "); Serial.print(heartRate);
    Serial.print(" bpm | SpO2: "); Serial.print(spo2);
    Serial.print(" % | Temp: "); Serial.print(temperature);
    Serial.print(" °C | Humidity: "); Serial.print(humidity);
    Serial.print(" | Flame: "); Serial.print(flameValue == LOW ? "Flame detected!" : "No flame");
    Serial.print(" | CO Level: "); Serial.println(coAnalog);
    tsLastReport = millis();
  }
}