<div align="center">

# Smart Water Monitor

### An IoT-based water tank monitoring and household consumption system with autonomous pump control and a real-time Windows desktop dashboard.

</div>

Smart Water Monitor combines an ESP32-based monitoring and control system with a native Windows desktop application. It provides real-time water tank telemetry, household consumption monitoring, pump status and control, system alerts, and notifications.

The ESP32 handles the actual monitoring and autonomous pump-control responsibilities, while the desktop application provides a graphical interface for monitoring and manual interaction.

The application communicates with the ESP32 through a bidirectional WebSocket connection. A Node.js WebSocket simulator is also included in this repository, allowing the desktop application to be tested without requiring the physical hardware.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Key Features](#key-features)
- [System Architecture](#system-architecture)
- [Communication and Operating Modes](#communication-and-operating-modes)
- [Pump Control and System Independence](#pump-control-and-system-independence)
- [Desktop Application](#desktop-application)
- [Hardware and Circuit Simulation](#hardware-and-circuit-simulation)
- [Physical End-to-End Testing](#physical-end-to-end-testing)
- [Technology Stack](#technology-stack)
- [Repository Structure](#repository-structure)
- [Running the WebSocket Simulator](#running-the-websocket-simulator)
- [Installing the Desktop Application](#installing-the-desktop-application)
- [Future Improvements](#future-improvements)

---

## Project Overview

Water storage and household consumption can be difficult to monitor without a reliable system that provides visibility into tank levels, water usage, and pump operation.

Smart Water Monitor addresses this by combining embedded hardware with a Windows desktop monitoring application.

The system is designed around three main responsibilities:

1. **Monitoring:** The ESP32 collects water-level and flow-related sensor data and makes telemetry available to the desktop application.
2. **Control:** The ESP32 independently manages automatic pump operation according to its configured control thresholds. Manual pump commands can also be issued through the desktop application.
3. **Visualization:** The WPF desktop application presents telemetry, pump status, connection information, consumption metrics, and system alerts through a unified dashboard.

The desktop application is not required for the embedded system to continue its autonomous operation.

## Key Features

### Real-Time Monitoring
- Live water tank level monitoring.
- Water volume and tank capacity information.
- Water flow and household consumption metrics.
- Pump operating status and operating mode.
- Sensor and system status information.

### Pump Management
- Automatic and manual operating modes.
- Manual pump ON/OFF commands through the desktop application.
- ESP32-controlled automatic pump operation based on configured thresholds.
- Autonomous operation independent of desktop connectivity.

### Connectivity
- Bidirectional WebSocket communication.
- ESP32 router-network connection mode.
- Direct connection to the ESP32-hosted Wi-Fi access point.
- Connection status monitoring and automatic reconnection support.

### Alerts and Notifications
- Tank-level warnings and critical alerts.
- Connection-loss notifications.
- Sensor and system fault indications.
- Windows desktop notifications and audio alerts.

### Desktop Experience
- Native Windows Presentation Foundation (WPF) application.
- Responsive dashboard layout.
- Application onboarding experience.
- Windows system-tray integration.
- Installer-based deployment with an uninstaller.

---

## System Architecture

The system uses the ESP32 as its primary embedded controller and telemetry source. The desktop application communicates with it over WebSockets.

A Node.js simulator provides an alternative communication endpoint for application development and testing.

### Architecture Diagram

```mermaid
flowchart TB
    subgraph Hardware["Physical Monitoring System"]
        Sensors["Water-Level and Flow Sensors"]
        ESP32["ESP32 Controller"]
        Pump["Pump and Relay Interface"]
        Sensors --> ESP32
        ESP32 --> Pump
        Pump --> ESP32
    end

    subgraph Desktop["Windows Desktop Application"]
        WPF["Smart Water Monitor<br/>WPF Dashboard"]
        Monitoring["Telemetry and Status Display"]
        Controls["Manual Pump Commands"]
        Alerts["Alerts and Notifications"]
        WPF --> Monitoring
        WPF --> Controls
        WPF --> Alerts
    end

    subgraph Testing["Development and Testing"]
        Simulator["Node.js WebSocket Simulator"]
    end

    ESP32 <-->|"Bidirectional WebSocket"| WPF
    Simulator <-->|"Bidirectional WebSocket"| WPF
```

The simulator and ESP32 are alternative communication sources for the desktop application. The simulator is not part of the physical system's operational control path.

### Communication Flow

**ESP32 to desktop application**
- The ESP32 provides telemetry updates.
- The desktop application receives and processes incoming data.
- The dashboard updates its displayed measurements and system states.

**Desktop application to ESP32**
- The desktop application can send manual pump commands.
- The ESP32 processes incoming commands and returns communication responses.
- In automatic mode, the ESP32 continues to follow its own configured thresholds; the desktop application does not take over automatic control.

---

## Communication and Operating Modes

### WebSocket Communication

WebSockets provide persistent, bidirectional communication between the desktop application and its connected endpoint.

Unlike a one-way telemetry arrangement, this allows the application to receive system updates while also sending supported commands.

The ESP32 is the primary endpoint in the deployed system. The Node.js simulator implements a corresponding two-way communication interface for desktop application testing.

### ESP32 Network Connection Modes

The application supports two ways of connecting to the ESP32.

**1. Router Mode**

The ESP32 and desktop computer connect to the same Wi-Fi router or local network.

```text
Desktop Application ─── Wi-Fi Router ─── ESP32
```

This allows both devices to communicate over the same local network.

**2. Direct Mode**

The ESP32 operates as a Wi-Fi access point, and the desktop computer connects directly to the network hosted by the ESP32.

```text
Desktop Application ───────── ESP32 Access Point
```

This provides a direct connection without requiring an external Wi-Fi router.

---

## Pump Control and System Independence

A key design decision is keeping autonomous pump control within the ESP32 rather than making it dependent on the desktop application.

### Automatic Mode

In automatic mode:

- The ESP32 monitors the water-level information.
- It evaluates the configured automatic pump-control thresholds.
- It independently determines when the pump should start or stop.
- The desktop application displays the operating state but does not manage the automatic control decisions.

The ESP32 continues this process whether the desktop application is connected, disconnected, or closed.

### Manual Mode

In manual mode:

- The user can issue pump ON and OFF commands through the desktop application.
- Commands are transmitted to the ESP32 through WebSocket communication.
- The ESP32 remains responsible for processing commands and enforcing its implemented control and safety logic.

**The ESP32 remains the authority for embedded pump operation.** The desktop application provides monitoring and a manual control interface; it is not the controller on which autonomous operation depends.

---

## Desktop Application

The desktop application is built with C# and Windows Presentation Foundation (WPF).

It brings the system's monitoring and interaction features together in a single dashboard.

### Dashboard

<!-- Screenshot: docs/images/dashboard.png -->
<p align="center">
  <img src="docs/images/dashboard.png" 
  alt="dashboard image" width="650"><br><br>
  <em>The main dashboard provides a consolidated view of tank level, consumption, pump operation, connectivity, and system status.</em>
</p>

### Tank Visualization

<!-- Screenshot: docs/images/tank-visualization.png -->
<p align="center">
  <img src="docs/images/tank-visualization.png" 
  alt="tank-visualization image" width="650"><br><br>
  <em>Visual representation of the tank's current water level and associated measurements.</em>
</p>

### Pump Control

<!-- Screenshot: docs/images/pump-control.png -->
<p align="center">
  <img src="docs/images/pump-control.png" 
  alt="pump-control image" width="650"><br><br>
  <em>Displays pump operating mode and provides the available manual control actions.</em>
</p>

### Connection Management

<!-- Screenshot: docs/images/connection-panel.png -->

<p align="center">
  <img src="docs/images/connection-panel.png" 
  alt="connection-panel image" width="650"><br><br>
  <em>Provides ESP32 connection configuration and connection-state information.</em>
</p>

### Onboarding Experience

<!-- Screenshot: docs/images/onboarding.png -->
<p align="center">
  <img src="docs/images/onboarding.png" 
  alt="onboarding image" width="650"><br><br>
  <em>Introduces users to the application and guides them through the initial setup experience.</em>
</p>

### Windows Notifications

<!-- Screenshot: docs/images/notifications.png -->
<p align="center">
  <img src="docs/images/notifications.png" 
  alt="notifications image" width="650"><br><br>
  <em>Desktop notifications provide system alerts independently of whether the main dashboard is currently in the foreground.</em>
</p>

---

## Hardware and Circuit Simulation

The embedded monitoring system is designed around an ESP32-WROOM-32 development board.

The hardware design includes water-level measurement, flow measurement, pump switching, and status indication.

### Intended Hardware Components

| Component | Purpose |
|---|---|
| ESP32-WROOM-32 | Main embedded controller |
| JSN-SR04T | Waterproof ultrasonic water-level measurement |
| YF-S201 | Water flow measurement |
| Relay module | Pump switching interface |
| LEDs | System status indication |
| Buzzer | Audible alerts |

### Wokwi Circuit Simulation

<!-- Screenshot: docs/images/wokwi-circuit.png -->
<p align="center">
  <img src="docs/images/wokwi-circuit.png" 
  alt="wokwi-circuit image" width="650"><br><br>
  <em>The Wokwi circuit illustrates the embedded system's sensor connections, relay interface, and status indicators.</em>
</p>

The circuit was also tested using Wokwi to verify the basic firmware and component interactions before physical hardware integration.

<!-- Screenshot: docs/images/wokwi-simulation.png -->
<p align="center">
  <img src="docs/images/wokwi-simulation.png" 
  alt="wokwi-simulation image" width="650"><br><br>
  <em>Wokwi simulation showing the running embedded system and its serial output.</em>
</p>

**Simulation note:** The Wokwi circuit uses an HC-SR04 ultrasonic sensor and a clock generator as simulation substitutes for the intended JSN-SR04T and YF-S201 sensors. These substitutes support functional simulation but do not constitute physical validation of the final sensors.

---

## Physical End-to-End Testing

The final system validation involves testing the complete communication and control path using the physical ESP32 hardware and connected monitoring components.

The physical end-to-end test covers:

1. Powering the ESP32 and connected hardware.
2. Establishing communication between the ESP32 and the desktop application.
3. Verifying telemetry updates on the dashboard.
4. Testing the supported router and direct Wi-Fi connection modes.
5. Verifying manual pump ON/OFF command communication.
6. Confirming that automatic pump operation follows the ESP32's configured thresholds.
7. Disconnecting the desktop application and confirming that autonomous ESP32 operation continues.
8. Reconnecting the desktop application and verifying that telemetry communication resumes.

Physical test results should be documented after the corresponding hardware tests have been performed. Wokwi simulation and Node.js simulator testing are separate from physical end-to-end validation.

---

## Technology Stack

| Area | Technology |
|---|---|
| Desktop application | C# |
| Desktop UI | Windows Presentation Foundation (WPF) |
| Target platform | Windows |
| Embedded controller | ESP32 |
| Embedded development | Arduino framework / C++ |
| Communication protocol | WebSocket |
| Desktop networking | .NET WebSocket implementation |
| Development simulator | Node.js |
| Simulator WebSocket library | `ws` |
| Circuit simulation | Wokwi |
| Installer | Inno Setup |
| Version control | Git |
| Repository hosting | GitHub |

---

## Repository Structure

This is the **public application and distribution repository**. It contains the documentation, simulator, and resources intended for public access. The WPF application source code is maintained separately in a private repository.

```text
SmartWaterMonitor--Application/
│
├── docs/
│   ├── architecture/
│   │
│   └── images/
│
├── Simulator/
│   ├── package.json
│   ├── package-lock.json
│   └── server.js
│
└── README.md
```

### Repository Responsibilities

| Repository | Responsibility |
|---|---|
| Private source repository | WPF application development and source code |
| Public application repository | Project documentation, simulator, and public resources |
| GitHub Releases | Distribution of the compiled Windows installer |

The public repository does not contain the private WPF application source code.

---

## Running the WebSocket Simulator

The Node.js simulator allows the desktop application to be tested without connecting to the physical ESP32.

It provides simulated telemetry and supports bidirectional communication with the desktop application, including handling supported pump and operating-mode commands.

### Requirements

- Node.js installed on your computer.
- Git installed if cloning the repository.
- Smart Water Monitor desktop application installed.

### 1. Clone the Repository

```bash
git clone https://github.com/DannieBest/SmartWaterMonitor--Application.git
```

### 2. Open the Simulator Directory

```bash
cd SmartWaterMonitor--Application/Simulator
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Start the Simulator

```bash
npm start
```

The simulator listens on port `8080`.

Its WebSocket endpoint is:

```text
ws://localhost:8080/ws/telemetry
```

### 5. Connect the Desktop Application

Configure the desktop application to connect to the simulator using the appropriate host address and port.

For a desktop application running on the same computer:

```text
Host: localhost
Port: 8080
Path: /ws/telemetry
```

For a desktop application running on another computer on the same network, use the simulator host computer's local IP address instead of `localhost`.

Once connected, the simulator can provide telemetry to the dashboard and participate in the supported two-way communication flow.

**Important:** The simulator is intended for development and testing. It does not replace the ESP32 or provide physical sensor measurements or real pump control.

---

## Installing the Desktop Application

The Windows desktop application is distributed through GitHub Releases as a standard Windows installer.

<badge color="success">Windows installer</badge>

### Installation Steps

1. Open the project's [latest GitHub Release](../../releases/latest).
2. Download the latest Smart Water Monitor Windows installer.
3. Run the downloaded installer.
4. Follow the installation wizard.
5. Launch Smart Water Monitor after installation.

The installer is built using Inno Setup and includes an uninstaller for removing the application.

## Download

Download the latest Windows installer from
[GitHub Releases](https://github.com/DannieBest/SmartWaterMonitor--Application/releases/latest).

---

## Future Improvements

Future development will focus primarily on completing and refining the physical hardware integration.

Planned improvements include:

- Physical integration and calibration of the JSN-SR04T ultrasonic sensor.
- Physical integration and calibration of the YF-S201 flow sensor.
- Further hardware-level validation of pump switching and electrical interfaces.
- Refinement of sensor reliability and fault detection.
- Additional testing of the complete physical monitoring system.

---

## Project Status

Smart Water Monitor has a developed Windows desktop application, a bidirectional WebSocket communication implementation, an ESP32-based control architecture, a Node.js testing simulator, and a Wokwi circuit simulation.

The public repository provides the documentation and simulator, while the compiled desktop installer is distributed through GitHub Releases.

Physical end-to-end validation is treated separately from software simulation and should be documented based on the results of actual hardware testing.

---

## Licensing

Smart Water Monitor uses separate licensing terms for its
application and simulator.

### Desktop Application

The Smart Water Monitor desktop application, compiled binaries,
and installer are proprietary software.

The application source code is maintained privately.
Downloading the installer does not grant permission to modify,
repackage, redistribute, or commercially distribute the application.

See the root [LICENSE](LICENSE) file for details.

### Node.js Simulator

The Node.js simulator is distributed under the ISC License.
You are free to use, modify, and distribute the simulator
subject to the terms of that license.

See [Simulator/LICENSE](Simulator/LICENSE).

### Documentation and Branding

Project documentation, diagrams, screenshots, logos, icons,
and branding materials are reserved to the SmartWaterMonitor Project.
All rights reserved unless otherwise stated.

---

**Smart Water Monitor**  
*IoT Water Tank Monitoring & Household Consumption System*<br><br>
*Copyright (c) 2026 HOLYdave_studios. All rights reserved.*
