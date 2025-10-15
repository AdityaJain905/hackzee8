# Safety Band Dashboard

A modern, responsive web dashboard for monitoring safety band sensor data in real-time. This project consists of an ESP8266-based backend and a dynamic frontend interface.

## Features

### 🛡️ Safety Monitoring
- **Heart Rate Monitoring**: Real-time heart rate tracking with alerts for abnormal readings
- **SpO2 Monitoring**: Blood oxygen saturation monitoring
- **Temperature & Humidity**: Environmental condition monitoring
- **Flame Detection**: Fire safety alerts with visual indicators
- **CO Level Monitoring**: Carbon monoxide detection with danger alerts

### 📊 Dynamic Dashboard
- **Real-time Updates**: Data refreshes every 2 seconds
- **Interactive Charts**: Live trending charts for all sensor data
- **Responsive Design**: Works on desktop, tablet, and mobile devices
- **Alert System**: Visual and audio alerts for safety conditions
- **Connection Status**: Real-time connection monitoring

### 🎨 Modern UI/UX
- **Safety-focused Color Scheme**: Blue theme with appropriate alert colors
- **Card-based Layout**: Clean, organized information display
- **Status Indicators**: Visual status lights and indicators
- **Accessibility**: High contrast mode and reduced motion support

## Hardware Requirements

### Sensors
- **MAX30100**: Heart rate and SpO2 sensor
- **DHT11**: Temperature and humidity sensor
- **Flame Sensor**: Digital flame detection
- **CO Sensor**: Analog carbon monoxide detection
- **LED**: Alert indicator

### Microcontroller
- **ESP8266 (NodeMCU)**: WiFi-enabled microcontroller

## Software Setup

### Backend (ESP8266)
1. Install Arduino IDE with ESP8266 board support
2. Install required libraries:
   - `MAX30100_PulseOximeter`
   - `DHT sensor library`
   - `ESP8266WiFi`
   - `ESP8266WebServer`

3. Update WiFi credentials in `saftery_band_backend.c`:
   ```cpp
   const char* ssid = "YOUR_WIFI_SSID";
   const char* password = "YOUR_WIFI_PASSWORD";
   ```

4. Upload the code to your ESP8266
5. Note the IP address displayed in Serial Monitor

### Frontend
1. Open `index.html` in a web browser
2. Update the API endpoint in `script.js` if needed:
   ```javascript
   const response = await fetch('http://YOUR_ESP8266_IP/api/sensors', {
   ```

## API Endpoints

### GET /api/sensors
Returns JSON data with all sensor readings:

```json
{
  "heartRate": 75.5,
  "spo2": 98.2,
  "temperature": 24.5,
  "humidity": 45.3,
  "flameDetected": false,
  "coLevel": 125,
  "timestamp": 12345678,
  "status": "ok"
}
```

## Alert Thresholds

### Heart Rate
- **Normal**: 60-100 bpm
- **Warning**: <60 or >100 bpm
- **Critical**: <50 or >120 bpm

### SpO2
- **Normal**: 95-100%
- **Warning**: 90-95%
- **Critical**: <90%

### Temperature
- **Normal**: 20-30°C
- **Warning**: 15-20°C or 30-35°C
- **Critical**: <15°C or >35°C

### CO Level
- **Normal**: 0-200 ppm
- **Warning**: 200-400 ppm
- **Danger**: >400 ppm

## File Structure

```
hackezee/
├── saftery_band_backend.c    # ESP8266 backend code
├── index.html                 # Main HTML file
├── styles.css                 # CSS styling
├── script.js                  # JavaScript functionality
└── README.md                  # This file
```

## Usage

1. **Power on** the ESP8266 with connected sensors
2. **Wait** for WiFi connection (check Serial Monitor for IP)
3. **Open** `index.html` in your web browser
4. **Monitor** real-time data and alerts
5. **Respond** to safety alerts as needed

## Safety Features

- **Visual Alerts**: Color-coded status indicators
- **Audio Alerts**: Sound notifications for critical conditions
- **Connection Monitoring**: Real-time connection status
- **Alert History**: Prevents duplicate alerts
- **Auto-hide**: Non-critical alerts auto-hide after 10 seconds

## Troubleshooting

### Connection Issues
- Verify WiFi credentials
- Check ESP8266 IP address in Serial Monitor
- Ensure frontend and backend are on same network

### Sensor Issues
- Check sensor connections
- Verify sensor power supply
- Check Serial Monitor for error messages

### Display Issues
- Clear browser cache
- Check browser console for JavaScript errors
- Verify all files are in the same directory

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is open source and available under the MIT License.

## Support

For issues and questions:
1. Check the troubleshooting section
2. Review Serial Monitor output
3. Check browser developer console
4. Create an issue with detailed information

---

**⚠️ Safety Notice**: This system is for monitoring purposes only. Always follow proper safety procedures and have backup safety systems in place.
