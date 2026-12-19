# Wayhome hardware to website prototype

The dashboard and `/hardware` page read telemetry directly from an attached USB serial device in a desktop browser. Readings stay in that browser unless the owner is signed in and has an active trip. In that case fresh GPS fixes are added to the active trip, and the public trip page can show them. A hardware SOS frame starts the website SOS flow once per minute at most. The website requires a configured `send-sos` Edge Function to message opted-in contacts.

## Browser connection

1. Flash `firmware/wayhome_usb_prototype.ino` to the ESP32 using Arduino IDE or Arduino CLI. Install the `TinyGPSPlus` library first. SMS is intentionally disabled in this prototype firmware.
2. Connect the locket by USB and close Arduino Serial Monitor or any other program using the port.
3. Open Wayhome on the same computer in a desktop Chromium browser at `http://localhost:3000/hardware` or an HTTPS deployment.
4. Select **Connect locket**, then choose the Silicon Labs CP210x device. Windows previously listed it as COM6, but the port number can change.
5. The page opens the port at 115200 baud and waits for newline-separated JSON telemetry. The firmware initializes and registers the modem before starting its monitoring loop, so initial telemetry can take a few minutes.

The browser asks for permission after the user selects Connect. A disconnect button closes the port. Web Serial is not a cross-browser or mobile-web integration; Chrome documents it for desktop platforms and requires a user gesture to request a serial port.

## Firmware message format

The firmware writes one JSON object followed by `\n` for each update. For example:

```json
{
  "type": "wayhome.telemetry",
  "state": "ready",
  "gpsFix": true,
  "lat": 12.345678,
  "lng": 76.54321,
  "accuracyMeters": null,
  "soundLevel": 312,
  "modemReady": true
}
```

Supported fields:

- `type`: exactly `wayhome.telemetry`
- `state`: `ready`, `alert`, or `offline`
- `gpsFix`: true only when GPS reports a fresh valid fix
- `lat`, `lng`: numbers when `gpsFix` is true, otherwise `null`
- `accuracyMeters`, `soundLevel`: number or `null`
- `modemReady`: true only after the modem is ready for use

The USB prototype sketch emits this frame about once per second after initialization, and immediately when an SOS starts or ends. Modem startup checks are bounded; without a responding modem or ready SIM, GPS and telemetry still start and SMS remains disabled. The page ignores other human-readable debug lines. GPS coordinates appear after the GPS module gets a fresh fix; this can take time and usually works best outdoors with a clear sky view. Do not print phone numbers, message bodies, authentication tokens, or SIM credentials in telemetry.

## Board compatibility

The photos show a development board consistent with the classic ESP32 layout, and the sketch pin map uses GPIO32, GPIO33, GPIO34 and UART2. They do not establish the exact ESP32 module or board revision. Confirm the module marking before flashing. This sketch is not for an ESP32-C3; if the module marking says ESP32-C3, stop and adapt the pin/UART map first. The USB CP210x identifies the USB serial bridge, not the ESP32 chip.

## Current limits

- Without a signed-in account and an active trip, the website reads data only over the local USB cable.
- The prototype firmware copy emits telemetry, but the website will show no readings until the sketch is compiled and flashed to the physical board.
- A connected USB port does not prove that GPS, modem, sound sensor, buzzer, battery or button wiring is correct.
- Remote live updates are sent from the signed-in browser over the user's Supabase session. Keep the browser open during a trip; Web Serial and browser location are not background services.
- Device alert state can be triggered by the sound threshold as well as the physical button in the prototype firmware. Confirm the sound sensor threshold outdoors before enabling real SMS credentials.
