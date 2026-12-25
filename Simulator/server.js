
const http = require("http");
const readline = require("readline");
const { WebSocketServer, WebSocket } = require("ws");

// ============================================================
// 1. SERVER CONFIGURATION
// ============================================================

const PORT = 8080;
const WEBSOCKET_PATH = "/ws/telemetry";

const TANK_CAPACITY = 1000;

// Simulated physical flow rates.
const PUMP_FLOW_RATE_LPM = 12.5;
const HOUSEHOLD_CONSUMPTION_RATE_LPM = 2.0;

// One real second represents one simulated minute.
const SIMULATION_TIME_SCALE = 60;

// Update telemetry every real second.
const SIMULATION_INTERVAL_MS = 1000;


// ============================================================
// 2. INITIAL SYSTEM STATE
// ============================================================

const systemState = {
    tankLevelPercent: 0,
    tankCapacityLitres: TANK_CAPACITY,
    currentVolumeLitres: 0,

    flowRateLitresPerMinute: 0,
    todayConsumptionLitres: 120,

    pumpRunning: false,
    automaticMode: true,

    sourceWaterAvailable: true,
    dryRunProtectionArmed: true,

    ultrasonicSensorActive: true,
    flowSensorActive: true
};


// ============================================================
// 3. HTTP AND WEBSOCKET SERVER
// ============================================================

const server = http.createServer();

const webSocketServer = new WebSocketServer({
    noServer: true
});

server.on("upgrade", (request, socket, head) => {

    const requestUrl = new URL(
        request.url,
        `http://${request.headers.host}`
    );

    if (requestUrl.pathname !== WEBSOCKET_PATH) {
        socket.write("HTTP/1.1 404 Not Found\r\n\r\n");
        socket.destroy();
        return;
    }

    webSocketServer.handleUpgrade(
        request,
        socket,
        head,
        (webSocket) => {
            webSocketServer.emit("connection", webSocket, request);
        }
    );
});


// ============================================================
// 4. UTILITY FUNCTIONS
// ============================================================

function updateTankPercentage() {

    systemState.tankLevelPercent =
        (systemState.currentVolumeLitres / TANK_CAPACITY) * 100;

    systemState.tankLevelPercent = Math.min(
        100,
        Math.max(0, systemState.tankLevelPercent)
    );
}


function sendMessage(webSocket, message) {

    if (webSocket.readyState === WebSocket.OPEN) {
        webSocket.send(JSON.stringify(message));
    }
}


function broadcastTelemetry() {

    updateTankPercentage();

    const telemetryMessage = {
        type: "telemetry",
        ...systemState
    };

    const message = JSON.stringify(telemetryMessage);

    for (const client of webSocketServer.clients) {

        if (client.readyState === WebSocket.OPEN) {
            client.send(message);
        }
    }
}


// ============================================================
// 5. SAFETY AND PUMP CONTROL RULES
// ============================================================

function hasSafetyFault() {

    return (
        !systemState.sourceWaterAvailable ||
        !systemState.dryRunProtectionArmed ||
        !systemState.ultrasonicSensorActive ||
        !systemState.flowSensorActive
    );
}


function applyPumpRules() {

    updateTankPercentage();

    // Safety interlocks apply in both operating modes.
    if (hasSafetyFault()) {

        systemState.pumpRunning = false;
        return;
    }

    // AUTOMATIC MODE
    if (systemState.automaticMode) {

        // Start filling below 30%.
        if (systemState.tankLevelPercent < 30) {
            systemState.pumpRunning = true;
        }

        // Stop filling at 98% or above.
        else if (systemState.tankLevelPercent >= 99) {
            systemState.pumpRunning = false;
        }

        // Between 30% and 98%, preserve the current pump state.
        // This allows an already-running pump to continue filling
        // after switching from Manual to Automatic mode.
    }

    // MANUAL MODE
    else {

        // Prevent the tank from exceeding the manual safety limit.
        if (systemState.tankLevelPercent >= 99) {
            systemState.pumpRunning = false;
        }
    }
}


// ============================================================
// 6. TANK SIMULATION
// ============================================================

function updateTankSimulation() {

    // Convert one real update interval into simulated minutes.
    const simulatedMinutes =
        (SIMULATION_INTERVAL_MS / 60000) * SIMULATION_TIME_SCALE;


    // --------------------------------------------------------
    // A. HOUSEHOLD WATER CONSUMPTION
    // --------------------------------------------------------

    const requestedConsumption =
        HOUSEHOLD_CONSUMPTION_RATE_LPM * simulatedMinutes;

    // Never consume more water than the tank contains.
    const actualConsumption = Math.min(
        systemState.currentVolumeLitres,
        requestedConsumption
    );

    systemState.currentVolumeLitres -= actualConsumption;

    // Record actual household consumption.
    systemState.todayConsumptionLitres += actualConsumption;


    // --------------------------------------------------------
    // B. PUMP WATER INFLOW
    // --------------------------------------------------------

    // Water enters the tank only while the pump is running.
    if (systemState.pumpRunning) {

        const pumpInflow =
            PUMP_FLOW_RATE_LPM * simulatedMinutes;

        systemState.currentVolumeLitres += pumpInflow;
    }


    // --------------------------------------------------------
    // C. TANK CAPACITY LIMITS
    // --------------------------------------------------------

    systemState.currentVolumeLitres = Math.min(
        TANK_CAPACITY,
        Math.max(0, systemState.currentVolumeLitres)
    );

    updateTankPercentage();
}


// ============================================================
// 7. COMMAND RESPONSE HANDLING
// ============================================================

function sendCommandResponse(
    webSocket,
    command,
    requestId,
    accepted,
    message
) {

    sendMessage(webSocket, {
        type: "command_response",
        command: command,
        requestId: requestId,
        accepted: accepted,
        message: message
    });
}


// ============================================================
// 8. PUMP COMMAND HANDLING
// ============================================================

function handlePumpCommand(webSocket, request) {

    const command = request.command;
    const requestId = request.requestId;

    // Pump commands are only accepted in Manual mode.
    if (systemState.automaticMode) {

        sendCommandResponse(
            webSocket,
            command,
            requestId,
            false,
            "Pump commands are unavailable in automatic mode."
        );

        return;
    }


    // STOP COMMAND
    // STOP is processed before the start safety checks.
    if (command === "stop") {

        systemState.pumpRunning = false;

        sendCommandResponse(
            webSocket,
            command,
            requestId,
            true,
            "Pump stopped successfully."
        );

        broadcastTelemetry();
        return;
    }


    // START COMMAND
    if (command === "start") {

        updateTankPercentage();

        if (systemState.tankLevelPercent >= 95) {

            sendCommandResponse(
                webSocket,
                command,
                requestId,
                false,
                "Tank level is too high. Pump cannot be started."
            );

            return;
        }


        if (!systemState.sourceWaterAvailable) {

            sendCommandResponse(
                webSocket,
                command,
                requestId,
                false,
                "Cannot start pump: water source is unavailable."
            );

            return;
        }


        if (!systemState.dryRunProtectionArmed) {

            sendCommandResponse(
                webSocket,
                command,
                requestId,
                false,
                "Cannot start pump: dry-run protection is not armed."
            );

            return;
        }


        if (!systemState.ultrasonicSensorActive) {

            sendCommandResponse(
                webSocket,
                command,
                requestId,
                false,
                "Cannot start pump: ultrasonic sensor is inactive."
            );

            return;
        }


        if (!systemState.flowSensorActive) {

            sendCommandResponse(
                webSocket,
                command,
                requestId,
                false,
                "Cannot start pump: flow sensor is inactive."
            );

            return;
        }


        systemState.pumpRunning = true;

        sendCommandResponse(
            webSocket,
            command,
            requestId,
            true,
            "Pump started successfully."
        );

        broadcastTelemetry();
        return;
    }


    // INVALID PUMP COMMAND
    sendCommandResponse(
        webSocket,
        command,
        requestId,
        false,
        "Invalid pump command."
    );
}


// ============================================================
// 9. OPERATING MODE COMMAND HANDLING
// ============================================================

function handleModeCommand(webSocket, request) {

    const mode = request.mode;
    const requestId = request.requestId;

    if (mode !== "automatic" && mode !== "manual") {

        sendCommandResponse(
            webSocket,
            mode,
            requestId,
            false,
            "Invalid operating mode."
        );

        return;
    }


    // Update the selected operating mode.
    systemState.automaticMode = mode === "automatic";


    // Immediately enforce the rules for the new mode.
    applyPumpRules();


    sendCommandResponse(
        webSocket,
        mode,
        requestId,
        true,
        `Operating mode changed to ${mode}.`
    );

    broadcastTelemetry();
}


// ============================================================
// 10. INCOMING WEBSOCKET MESSAGE HANDLING
// ============================================================

function handleCommand(webSocket, rawMessage) {

    let request;

    try {

        request = JSON.parse(rawMessage.toString());

    } catch (error) {

        console.error("Invalid JSON received:", error.message);
        return;
    }


    // Every command must contain a request ID.
    if (
        typeof request.requestId !== "string" ||
        request.requestId.trim().length === 0
    ) {

        console.warn("Command rejected: missing requestId.");
        return;
    }


    // Route commands according to their message type.
    switch (request.type) {

        case "pump_command":

            handlePumpCommand(webSocket, request);
            break;


        case "mode_command":

            handleModeCommand(webSocket, request);
            break;


        default:

            sendCommandResponse(
                webSocket,
                request.command ?? request.mode ?? "unknown",
                request.requestId,
                false,
                "Unknown command type."
            );

            break;
    }
}


// ============================================================
// 11. WEBSOCKET CONNECTION EVENTS
// ============================================================

webSocketServer.on("connection", (webSocket, request) => {

    console.log(
        `Desktop application connected: ${request.socket.remoteAddress}`
    );

    // Send the latest system state immediately.
    broadcastTelemetry();


    webSocket.on("message", (message) => {

        handleCommand(webSocket, message);
    });


    webSocket.on("close", () => {

        console.log("Desktop application disconnected.");

        // Do not stop the pump simply because the desktop
        // application disconnected.
        // The simulator continues enforcing its own rules.
    });


    webSocket.on("error", (error) => {

        console.error("WebSocket client error:", error.message);
    });
});


 // ============================================================
 // 12. SIMULATOR CONSOLE AND FAULT INJECTION
 // ============================================================

const terminal = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});


// DISPLAY AVAILABLE COMMANDS
function showHelp() {

    console.log("\n========== SIMULATOR COMMANDS ==========");

    console.log("source off/on       - Disable/restore water source");
    console.log("dryrun off/on       - Disable/restore dry-run protection");
    console.log("ultrasonic off/on   - Disable/restore ultrasonic sensor");
    console.log("flow off/on         - Disable/restore flow sensor");

    console.log("----------------------------------------");

    console.log("status              - Display current system state");
    console.log("help                - Display available commands");
    console.log("exit                - Stop the simulator");

    console.log("========================================\n");
}


// DISPLAY CURRENT SIMULATOR STATE
function showSimulatorStatus() {

    console.log("\n========== SIMULATOR STATUS ==========");

    console.log(
        `Tank level: ${systemState.tankLevelPercent.toFixed(1)}%`
    );

    console.log(
        `Current volume: ${systemState.currentVolumeLitres.toFixed(1)} L`
    );

    console.log(
        `Pump running: ${systemState.pumpRunning}`
    );

    console.log(
        `Operating mode: ${systemState.automaticMode ? "Automatic" : "Manual"}`
    );

    console.log(
        `Water source available: ${systemState.sourceWaterAvailable}`
    );

    console.log(
        `Dry-run protection armed: ${systemState.dryRunProtectionArmed}`
    );

    console.log(
        `Ultrasonic sensor active: ${systemState.ultrasonicSensorActive}`
    );

    console.log(
        `Flow sensor active: ${systemState.flowSensorActive}`
    );

    console.log("======================================\n");
}


// PROCESS FAULT INJECTION COMMANDS
function handleTerminalCommand(input) {

    const parts = input.trim().toLowerCase().split(/\s+/);

    const command = parts[0];
    const action = parts[1];

    if (!command) {
        return;
    }

    // HELP
    if (command === "help") {
        showHelp();
        return;
    }

    // STATUS
    if (command === "status") {
        showSimulatorStatus();
        return;
    }

    // EXIT
    if (command === "exit") {

        console.log("\nStopping Smart Water Monitor Simulator...");

        terminal.close();

        for (const client of webSocketServer.clients) {
            client.close();
        }

        webSocketServer.close(() => {
            server.close(() => {
                process.exit(0);
            });
        });

        return;
    }


    // MAP CONSOLE COMMANDS TO TELEMETRY PROPERTIES
    const faultProperties = {
        source: "sourceWaterAvailable",
        dryrun: "dryRunProtectionArmed",
        ultrasonic: "ultrasonicSensorActive",
        flow: "flowSensorActive"
    };

    const property = faultProperties[command];

    if (!property) {
        console.log(`Unknown command: ${command}. Type "help" for commands.`);
        return;
    }

    if (action !== "on" && action !== "off") {
        console.log(`Invalid action. Use: ${command} on OR ${command} off`);
        return;
    }


    // UPDATE THE SIMULATED HARDWARE CONDITION
    const newValue = action === "on";

    if (systemState[property] === newValue) {
        console.log(`${command} is already ${action}.`);
        return;
    }

    systemState[property] = newValue;


    // IMMEDIATELY ENFORCE EXISTING PUMP SAFETY RULES
    applyPumpRules();

    systemState.flowRateLitresPerMinute =
        systemState.pumpRunning
            ? PUMP_FLOW_RATE_LPM
            : 0;


    // IMMEDIATELY SEND UPDATED TELEMETRY
    broadcastTelemetry();


    console.log(
        `\n[SIMULATOR] ${command.toUpperCase()} changed to ${action.toUpperCase()}.`
    );

    console.log("Updated telemetry sent to connected application.\n");
}


// LISTEN FOR TERMINAL INPUT
terminal.on("line", (input) => {

    handleTerminalCommand(input);

    if (terminal.closed === false) {
        terminal.prompt();
    }
});


// INITIALISE TERMINAL
console.log("\nSimulator console ready.");

showHelp();

terminal.setPrompt("simulator> ");
terminal.prompt();


// ============================================================
// 12. MAIN SIMULATION LOOP
// ============================================================

setInterval(() => {

    // Enforce automatic operation and safety rules first.
    applyPumpRules();


    // Simulate household consumption and pump inflow.
    updateTankSimulation();


    // Recheck thresholds after the tank volume changes.
    applyPumpRules();


    // Simulated flow sensor feedback.
    systemState.flowRateLitresPerMinute =
        systemState.pumpRunning
            ? PUMP_FLOW_RATE_LPM
            : 0;


    // Broadcast updated telemetry to connected clients.
    broadcastTelemetry();

}, SIMULATION_INTERVAL_MS);


// ============================================================
// 13. START SERVER
// ============================================================

server.listen(PORT, "0.0.0.0", () => {

    console.log("------------------------------------------");
    console.log("SMART WATER MONITOR SIMULATOR");
    console.log("------------------------------------------");

    console.log(`HTTP server running on port ${PORT}`);

    console.log(
        `WebSocket endpoint: ws://localhost:${PORT}${WEBSOCKET_PATH}`
    );

    console.log(`Tank capacity: ${TANK_CAPACITY} litres`);

    console.log(`Pump flow rate: ${PUMP_FLOW_RATE_LPM} L/min`);

    console.log(
        `Household consumption: ${HOUSEHOLD_CONSUMPTION_RATE_LPM} L/min`
    );

    console.log(
        `Simulation time scale: ${SIMULATION_TIME_SCALE}x`
    );

    console.log("------------------------------------------");
});
