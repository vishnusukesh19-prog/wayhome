/*
  ESP32 + A7670C-LASC (Airtel) + GPS + Sound Sensor
  Women's Safety Locket

  UART0 (Serial)  — USB website telemetry + debug monitor
  UART1 (Serial1) — GPS
  UART2 (Serial2) — A7670C modem

  ── PIN MAP ──────────────────────────────────────
  SIM A7670C  TX → ESP32 GPIO16  (UART2 RX)
  SIM A7670C  RX → ESP32 GPIO17  (UART2 TX)
  GPS         TX → ESP32 GPIO32  (UART1 RX)
  GPS         RX → ESP32 GPIO33  (UART1 TX)
  Sound sensor   → GPIO34  (analog in)
  Buzzer         → GPIO25
  SOS Button     → GPIO26
  ─────────────────────────────────────────────────
*/

#include <TinyGPS++.h>

// Optional private config is deliberately ignored by git; default stays SMS-safe.
#if __has_include("wayhome_config.h")
#include "wayhome_config.h"
#endif
#ifndef WAYHOME_SMS_ENABLED
#define WAYHOME_SMS_ENABLED 0
#endif
#ifndef WAYHOME_EMERGENCY_NUMBER
#define WAYHOME_EMERGENCY_NUMBER ""
#endif

// ── Serial ports ──────────────────────────────
#define SIM_RX    16
#define SIM_TX    17
#define SIM_BAUD  115200

#define GPS_RX    32    // ← move GPS TX wire to GPIO32
#define GPS_TX    33
#define GPS_BAUD  9600

HardwareSerial simSerial(2);   // UART2 = SIM
HardwareSerial GPSSerial(1);   // UART1 = GPS

// ── Pins ──────────────────────────────────────
#define SOUND_PIN    34
#define BUZZER_PIN   25
#define SOS_BUTTON   26

// ── Thresholds ────────────────────────────────
const int soundThreshold = 2200;
const int triggerCount   = 10;

// ── State ─────────────────────────────────────
TinyGPSPlus gps;
int  loudCounter    = 0;
bool simReady       = false;
bool sosInProgress  = false;   // prevent re-entrant SOS

bool gpsFixIsFresh();

// ═════════════════════════════════════════════
//  AT command helper
// ═════════════════════════════════════════════
String atCmd(const char* cmd, uint32_t timeout_ms = 6000) {
  while (simSerial.available()) simSerial.read();
  simSerial.println(cmd);
  Serial.print("[→] "); Serial.println(cmd);
  String r = "";
  uint32_t t = millis();
  while (millis() - t < timeout_ms) {
    while (simSerial.available()) {
      char c = simSerial.read(); r += c; Serial.write(c);
      t = millis();
    }
    if (r.indexOf("OK") != -1 || r.indexOf("ERROR") != -1) break;
  }
  return r;
}

bool waitFor(const char* token, uint32_t timeout_ms) {
  String buf = "";
  uint32_t t = millis();
  while (millis() - t < timeout_ms) {
    while (simSerial.available()) {
      char c = simSerial.read(); buf += c; Serial.write(c);
    }
    if (buf.indexOf(token) != -1) return true;
  }
  return false;
}

// ═════════════════════════════════════════════
//  Boot & network setup
// ═════════════════════════════════════════════
bool waitStableBoot() {
  Serial.println("[…] Checking modem startup…");
  for (uint8_t attempt = 0; attempt < 12; attempt++) {
    if (atCmd("AT", 1000).indexOf("OK") != -1) {
      Serial.println("[✓] Modem responds to AT commands");
      return true;
    }
    delay(500);
  }
  Serial.println("[!] Modem not responding; continuing with GPS and local telemetry");
  return false;
}

void configureAirtel() {
  Serial.println("\n=== AIRTEL CONFIG ===");
  atCmd("AT+COPS=2", 10000);
  delay(2000);
  atCmd("AT+CNMP=38", 5000);
  delay(5000);
  atCmd("AT+CMEE=2", 2000);
  atCmd("AT+CGDCONT=1", 3000);
  atCmd("AT+CGDCONT=1,\"IP\",\"airtelgprs.com\"", 5000);

  Serial.println("[→] Registering on Airtel LTE…");
  String r = atCmd("AT+COPS=1,2,\"40445\",7", 60000);
  if (r.indexOf("OK") == -1) {
    r = atCmd("AT+COPS=1,2,\"404045\",7", 60000);
    if (r.indexOf("OK") == -1) {
      Serial.println("[!] Manual reg failed — auto");
      atCmd("AT+COPS=0", 15000);
    }
  }
  delay(3000);
  Serial.println("=== CONFIG DONE ===\n");
}

bool waitRegistered(uint32_t timeout_ms = 120000) {
  Serial.println("[…] Waiting for network registration…");
  uint32_t t = millis();
  while (millis() - t < timeout_ms) {
    String cereg = atCmd("AT+CEREG?", 2000);
    String creg  = atCmd("AT+CREG?",  2000);
    bool ok = cereg.indexOf(",1") != -1 || cereg.indexOf(",5") != -1 ||
              creg.indexOf(",1")  != -1 || creg.indexOf(",5")  != -1;
    if (ok) {
      Serial.println("[✓] Registered on Airtel!");
      atCmd("AT+CSQ", 2000);
      return true;
    }
    if (creg.indexOf(",3") != -1 || cereg.indexOf(",3") != -1) {
      Serial.println("[!] Denied — check SIM activation");
      atCmd("AT+CEER", 3000);
      return false;
    }
    delay(8000);
  }
  return false;
}

// ═════════════════════════════════════════════
//  SMS sender
// ═════════════════════════════════════════════
bool sendSMS(const char* number, String text) {
  if (!simReady) { Serial.println("[!] SIM not ready, skipping SMS"); return false; }
  if (atCmd("AT+CMGF=1").indexOf("OK") == -1) return false;
  while (simSerial.available()) simSerial.read();
  simSerial.println(String("AT+CMGS=\"") + number + "\"");
  Serial.println("[→] AT+CMGS=\"" + String(number) + "\"");
  if (!waitFor(">", 6000)) { Serial.println("[✗] No '>' prompt"); return false; }
  simSerial.print(text);
  simSerial.write(0x1A);
  if (waitFor("+CMGS:", 30000)) { Serial.println("[✓] SMS sent!"); return true; }
  Serial.println("[✗] SMS failed");
  return false;
}

// Send an SMS only in an explicitly enabled build with a configured number.
bool sendSafetyMessage(const String& message) {
#if WAYHOME_SMS_ENABLED
  if (strlen(WAYHOME_EMERGENCY_NUMBER) < 8) {
    Serial.println("[!] SMS is enabled but no valid test number is configured");
    return false;
  }
  return sendSMS(WAYHOME_EMERGENCY_NUMBER, message);
#else
  (void)message;
  Serial.println("[info] SMS disabled in USB website prototype");
  return false;
#endif
}

// Browser-to-device command: WAYHOME_SOS|+E164,+E164\n
// The browser forwards only contacts whose consent is confirmed.
void handleUsbCommand(String command) {
  const String prefix = "WAYHOME_SOS|";
  if (!command.startsWith(prefix)) return;
  String list = command.substring(prefix.length());
  uint8_t sent = 0;
  uint8_t failed = 0;
  String message = "WAYHOME SOS: Please check on me.";
  if (gpsFixIsFresh()) {
    message += " Location: https://maps.google.com/?q=";
    message += String(gps.location.lat(), 6);
    message += ",";
    message += String(gps.location.lng(), 6);
  } else {
    message += " GPS location is not available yet.";
  }

  if (!simReady) {
    Serial.println("[SOS] Not sent: SIM is missing or the modem is not registered.");
    Serial.println("{\"type\":\"wayhome.sos.result\",\"sent\":0,\"failed\":0,\"error\":\"modem_not_ready\"}");
    return;
  }

  uint8_t recipientCount = 0;
  int start = 0;
  while (start < list.length() && recipientCount < 5) {
    int comma = list.indexOf(',', start);
    String number = comma < 0 ? list.substring(start) : list.substring(start, comma);
    bool valid = number.length() >= 9 && number.length() <= 16 && number[0] == '+';
    for (uint8_t i = 1; valid && i < number.length(); i++) {
      if (number[i] < '0' || number[i] > '9') valid = false;
    }
    if (!valid) {
      failed++;
    } else if (sendSMS(number.c_str(), message)) {
      sent++;
    } else {
      failed++;
    }
    recipientCount++;
    if (comma < 0) break;
    start = comma + 1;
  }
  Serial.print("{\"type\":\"wayhome.sos.result\",\"sent\":");
  Serial.print(sent);
  Serial.print(",\"failed\":");
  Serial.print(failed);
  Serial.println("}");
}

// ═════════════════════════════════════════════
//  Buzzer alert
// ═════════════════════════════════════════════
void buzzAlert() {
  for (int i = 0; i < 5; i++) {
    digitalWrite(BUZZER_PIN, HIGH); delay(300);
    digitalWrite(BUZZER_PIN, LOW);  delay(300);
  }
}

// Newline-delimited JSON telemetry consumed by the local Wayhome /hardware page.
uint32_t lastTelemetryAt = 0;
char usbCommandBuffer[160];
uint8_t usbCommandLength = 0;
bool usbCommandOverflow = false;
bool gpsFixIsFresh() {
  return gps.location.isValid() && gps.location.age() <= 10000;
}

void emitTelemetry(int soundValue, bool force = false) {
  const uint32_t now = millis();
  if (!force && now - lastTelemetryAt < 1000) return;
  lastTelemetryAt = now;
  const bool hasFix = gpsFixIsFresh();

  Serial.print("{\"type\":\"wayhome.telemetry\",\"state\":\"");
  Serial.print(sosInProgress ? "alert" : simReady ? "ready" : "offline");
  Serial.print("\",\"gpsFix\":");
  Serial.print(hasFix ? "true" : "false");
  Serial.print(",\"lat\":");
  if (hasFix) Serial.print(gps.location.lat(), 6); else Serial.print("null");
  Serial.print(",\"lng\":");
  if (hasFix) Serial.print(gps.location.lng(), 6); else Serial.print("null");
  Serial.print(",\"accuracyMeters\":null,\"soundLevel\":");
  Serial.print(soundValue);
  Serial.print(",\"modemReady\":");
  Serial.print(simReady ? "true" : "false");
  Serial.println("}");
}

// ═════════════════════════════════════════════
//  SOS trigger — called from sound or button
// ═════════════════════════════════════════════
void triggerSOS(String reason) {
  if (sosInProgress) return;
  sosInProgress = true;

  Serial.println("=================================");
  Serial.println("EMERGENCY ALERT!");
  Serial.println(reason);
  emitTelemetry(analogRead(SOUND_PIN), true);

  buzzAlert();

  // Build SMS message
  String msg = "BACHAO BACHAO!\n" + reason + "\n";

  if (gps.location.isValid()) {
    float lat = gps.location.lat();
    float lng = gps.location.lng();
    String link = "https://maps.google.com/?q=" +
                  String(lat, 6) + "," + String(lng, 6);
    msg += "Location: " + link;
    Serial.println("GPS: " + link);
  } else {
    msg += "GPS not fixed yet.";
    Serial.println("[!] GPS not fixed");
  }

  // Send to your emergency number
  sendSafetyMessage(msg);

  Serial.println("=================================");
  sosInProgress = false;
  emitTelemetry(analogRead(SOUND_PIN), true);
}

// ═════════════════════════════════════════════
//  Setup
// ═════════════════════════════════════════════
void setup() {
  Serial.begin(115200);
  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(SOS_BUTTON, INPUT_PULLUP);

  // GPS on UART1
  GPSSerial.begin(GPS_BAUD, SERIAL_8N1, GPS_RX, GPS_TX);

  // SIM on UART2
  simSerial.begin(SIM_BAUD, SERIAL_8N1, SIM_RX, SIM_TX);
  delay(1000);

  Serial.println("\n=== Women's Safety Locket ===");
  Serial.println("GPS  : UART1 RX=GPIO32 TX=GPIO33");
  Serial.println("SIM  : UART2 RX=GPIO16 TX=GPIO17");
  Serial.println("Sound: GPIO34  Buzzer: GPIO25  SOS: GPIO26\n");

  // The modem/SIM are optional. Keep GPS and USB telemetry available without them.
  if (waitStableBoot()) {
    atCmd("ATE0");
    atCmd("AT+CMEE=2", 2000);
    String simStatus = atCmd("AT+CPIN?", 3000);
    if (simStatus.indexOf("+CPIN: READY") == -1) {
      Serial.println("[!] No ready SIM detected — SMS disabled; GPS/USB telemetry continue");
    } else {
      configureAirtel();
      simReady = waitRegistered(120000);
      if (!simReady) Serial.println("[!] Network unavailable — SMS disabled");
      else           Serial.println("[✓] SIM registered — SMS path ready when configured");
    }
  }

  Serial.println("\n[✓] Monitoring started\n");
}

// ═════════════════════════════════════════════
//  Loop
// ═════════════════════════════════════════════
void loop() {
  // Read website commands without interrupting the continuous GPS feed.
  while (Serial.available()) {
    const char c = Serial.read();
    if (c == '\r') continue;
    if (c == '\n') {
      if (!usbCommandOverflow && usbCommandLength > 0) {
        usbCommandBuffer[usbCommandLength] = '\0';
        handleUsbCommand(String(usbCommandBuffer));
      }
      usbCommandLength = 0;
      usbCommandOverflow = false;
    } else if (usbCommandLength < sizeof(usbCommandBuffer) - 1) {
      usbCommandBuffer[usbCommandLength++] = c;
    } else {
      usbCommandOverflow = true;
    }
  }

  // Feed GPS
  while (GPSSerial.available()) gps.encode(GPSSerial.read());

  // Sound detection
  int soundValue = analogRead(SOUND_PIN);
  emitTelemetry(soundValue);

  if (soundValue > soundThreshold) {
    loudCounter++;
    Serial.print("[Sound] "); Serial.print(soundValue);
    Serial.print("  count="); Serial.println(loudCounter);
  } else {
    loudCounter = 0;
  }

  if (loudCounter >= triggerCount) {
    triggerSOS("Loud Voice/Noise Detected");
    loudCounter = 0;
  }

  // SOS button
  if (digitalRead(SOS_BUTTON) == LOW) {
    triggerSOS("SOS Button Pressed");
    delay(2000);
  }

  delay(50);
}
