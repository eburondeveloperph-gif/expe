# Realtime STT Whisper Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a standalone Realtime Speech-to-Text (STT) testing environment inside the `stt-whisper` folder, downloading `openai/whisper-base` locally, and building a fully self-contained WebSockets-based backend (FastAPI) and beautifully styled frontend (HTML/CSS/JS) to record mic input and transcribe it in real-time.

**Architecture:** A standalone Python backend running FastAPI and WebSockets loads the local Whisper model. The web browser captures mic audio using Web Audio API, downsamples it to 16kHz mono in real-time, and streams Float32 PCM binary packets over WebSockets. The backend accumulates audio, runs the Whisper model on a sliding window, and streams transcription text back.

**Tech Stack:** Python, FastAPI, WebSockets, Transformers, PyTorch, NumPy, Web Audio API, HTML5, Tailwind CSS.

---

## File Structure

```
stt-whisper/
├── pyproject.toml      # Package dependencies managed by uv
├── main.py             # FastAPI backend with WebSockets and local Whisper inference
├── model/              # Subfolder containing downloaded model files (openai/whisper-base)
└── static/
    └── index.html      # Beautiful interactive frontend for testing realtime STT
```

---

### Task 1: Create Directory and Configure Dependencies

**Files:**
- Create: `stt-whisper/pyproject.toml`

- [ ] **Step 1: Write `pyproject.toml`**
  Write a standard modern `pyproject.toml` file configuration specifying all required dependencies for PyTorch, Transformers, NumPy, and FastAPI.

```toml
[project]
name = "stt-whisper"
version = "0.1.0"
description = "Realtime Whisper Speech to Text"
requires-python = ">=3.10"
dependencies = [
    "fastapi>=0.110.0",
    "uvicorn>=0.28.0",
    "websockets>=12.0",
    "transformers>=4.38.0",
    "torch>=2.2.0",
    "numpy>=1.24.0",
]
```

- [ ] **Step 2: Initialize virtual environment and install dependencies**
  Run `uv venv` and `uv pip install -e .` (or `uv sync`) inside the `stt-whisper` directory to ensure all dependencies are resolved successfully.

Run:
```bash
mkdir -p stt-whisper
cd stt-whisper
uv venv
source .venv/bin/activate
uv pip install -e .
```
Expected: Successfully creates virtual environment and installs PyTorch, Transformers, FastAPI, and other dependencies.

---

### Task 2: Download Whisper Model Locally

**Files:**
- Create: `stt-whisper/model/` (downloaded files)

- [ ] **Step 1: Download model from Hugging Face**
  Use the pre-installed `huggingface-cli` to download `openai/whisper-base` directly into the `stt-whisper/model` directory. This ensures the model runs fully locally without external network calls during execution.

Run:
```bash
huggingface-cli download openai/whisper-base --local-dir stt-whisper/model
```
Expected: Successfully downloads all model files (config, safe tensors, vocabulary/tokenizer files) into the `stt-whisper/model` folder.

---

### Task 3: Implement Python Backend

**Files:**
- Create: `stt-whisper/main.py`

- [ ] **Step 1: Implement FastAPI server with local Whisper model loading and WebSocket processing**
  Write `main.py` to:
  1. Detect hardware acceleration (CPU or Apple Silicon MPS).
  2. Load the locally downloaded Whisper model and processor.
  3. Set up a WebSocket endpoint `/ws` that accepts binary Float32 chunks, processes them, runs local inference, and returns transcription JSON.
  4. Serve static frontend files from `static/` directory.

```python
import os
import numpy as np
import torch
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.staticfiles import StaticFiles
from transformers import WhisperProcessor, WhisperForConditionalGeneration

app = FastAPI()

# Detect hardware acceleration
device = "cpu"
if torch.cuda.is_available():
    device = "cuda"
elif torch.backends.mps.is_available():
    device = "mps"

print(f"Loading Whisper model on device: {device}...")

# Load model and processor locally
model_dir = os.path.abspath("./model")
processor = WhisperProcessor.from_pretrained(model_dir)
model = WhisperForConditionalGeneration.from_pretrained(model_dir).to(device)

print("Whisper model loaded successfully!")

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    print("WebSocket connection accepted.")
    audio_buffer = []
    
    try:
        while True:
            # Receive raw message from client
            message = await websocket.receive()
            
            # Handle control commands (text)
            if "text" in message:
                command = message["text"]
                if command == "reset":
                    audio_buffer = []
                    print("Inference audio buffer reset.")
                    await websocket.send_json({"status": "reset_success"})
                    continue
            
            # Handle audio stream (binary)
            if "bytes" in message and message["bytes"] is not None:
                data = message["bytes"]
                # Convert binary float32 PCM to NumPy array
                chunk = np.frombuffer(data, dtype=np.float32)
                audio_buffer.append(chunk)
                
                # Concatenate all accumulated chunks
                full_audio = np.concatenate(audio_buffer)
                
                # We need at least 0.5s of audio (8000 samples at 16kHz) to run inference
                if len(full_audio) < 8000:
                    continue
                
                # Limit buffer to 30 seconds to keep latency low
                max_samples = 16000 * 30
                if len(full_audio) > max_samples:
                    full_audio = full_audio[-max_samples:]
                    audio_buffer = [full_audio]
                
                # Run model inference
                with torch.no_grad():
                    input_features = processor(full_audio, sampling_rate=16000, return_tensors="pt").input_features.to(device)
                    predicted_ids = model.generate(input_features)
                    transcription = processor.batch_decode(predicted_ids, skip_special_tokens=True)[0]
                
                # Send the transcription result back to client
                await websocket.send_json({
                    "text": transcription.strip(),
                    "buffer_duration": len(full_audio) / 16000
                })
                
    except WebSocketDisconnect:
        print("WebSocket disconnected.")
    except Exception as e:
        print(f"Error during WebSocket processing: {e}")
        try:
            await websocket.send_json({"error": str(e)})
        except:
            pass

# Serve static files
os.makedirs("static", exist_ok=True)
app.mount("/", StaticFiles(directory="static", html=True), name="static")
```

---

### Task 4: Implement Web Frontend

**Files:**
- Create: `stt-whisper/static/index.html`

- [ ] **Step 1: Implement a beautiful web user interface for realtime recording and visualization**
  Write a high-performance single-page app utilizing Web Audio API to stream 16kHz downsampled audio to the WebSocket backend, visualize input audio using an canvas oscilloscope, and display transcriptions in real-time.

```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Realtime Whisper STT</title>
    <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-gray-950 text-gray-100 min-h-screen flex flex-col justify-between">
    <!-- Header -->
    <header class="border-b border-gray-800 bg-gray-900/50 backdrop-blur px-6 py-4 flex items-center justify-between">
        <div class="flex items-center space-x-3">
            <div class="w-3 h-3 bg-indigo-500 rounded-full animate-pulse"></div>
            <h1 class="text-xl font-bold tracking-tight text-white">Orbit Realtime Whisper STT</h1>
        </div>
        <div id="statusBadge" class="px-3 py-1 text-xs rounded-full bg-red-950 text-red-400 border border-red-800 font-medium transition-all duration-300">
            Disconnected
        </div>
    </header>

    <!-- Main Content -->
    <main class="max-w-4xl w-full mx-auto p-6 flex-grow flex flex-col space-y-6 justify-center">
        <!-- Visualizer & Controls Card -->
        <div class="bg-gray-900 border border-gray-800 rounded-2xl p-6 shadow-xl flex flex-col items-center space-y-6">
            <!-- Audio Visualization -->
            <div class="w-full h-24 bg-gray-950 border border-gray-800 rounded-xl overflow-hidden relative">
                <canvas id="visualizer" class="w-full h-full"></canvas>
                <div id="recordingIndicator" class="absolute top-3 right-3 hidden items-center space-x-2 bg-red-950/80 border border-red-800 px-2 py-1 rounded text-[10px] text-red-400 font-semibold uppercase tracking-wider">
                    <span class="w-2 h-2 bg-red-500 rounded-full animate-ping"></span>
                    <span>Live</span>
                </div>
            </div>

            <!-- Buttons -->
            <div class="flex flex-wrap gap-4 justify-center">
                <button id="startBtn" class="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl shadow-lg shadow-indigo-600/20 transition-all duration-200 flex items-center space-x-2">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"></path></svg>
                    <span>Start Transcribing</span>
                </button>
                <button id="stopBtn" disabled class="px-6 py-3 bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white font-semibold rounded-xl border border-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center space-x-2">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 10a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H10a1 1 0 01-1-1v-4z"></path></svg>
                    <span>Stop</span>
                </button>
                <button id="resetBtn" class="px-6 py-3 bg-gray-900 hover:bg-gray-800 text-gray-300 font-semibold rounded-xl border border-gray-800 transition-all duration-200 flex items-center space-x-2">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 1121.21 7.89M9 11l3-3 3 3m-3-3v12"></path></svg>
                    <span>Reset Buffer</span>
                </button>
            </div>
        </div>

        <!-- Transcript Output -->
        <div class="flex-grow flex flex-col space-y-2">
            <label class="text-sm font-semibold text-gray-400 tracking-wider uppercase px-1">Transcript</label>
            <div class="flex-grow min-h-[250px] bg-gray-900 border border-gray-800 rounded-2xl p-6 relative overflow-y-auto max-h-[400px]">
                <p id="transcriptText" class="text-lg text-gray-400 italic leading-relaxed">Your real-time transcription will appear here. Start speaking...</p>
                <div id="bufferIndicator" class="absolute bottom-4 right-4 text-xs text-gray-500 bg-gray-950 px-2 py-1 rounded border border-gray-800 hidden">
                    Buffer: <span id="bufferSec">0.0</span>s
                </div>
            </div>
        </div>
    </main>

    <!-- Footer -->
    <footer class="border-t border-gray-800 bg-gray-900/20 px-6 py-4 text-center text-xs text-gray-500">
        Orbit STT Sandbox — Running Whisper-base locally.
    </footer>

    <!-- Script Processing -->
    <script>
        let socket = null;
        let audioContext = null;
        let mediaStream = null;
        let processorNode = null;
        let sourceNode = null;
        let analyserNode = null;
        
        const statusBadge = document.getElementById('statusBadge');
        const startBtn = document.getElementById('startBtn');
        const stopBtn = document.getElementById('stopBtn');
        const resetBtn = document.getElementById('resetBtn');
        const transcriptText = document.getElementById('transcriptText');
        const recordingIndicator = document.getElementById('recordingIndicator');
        const bufferIndicator = document.getElementById('bufferIndicator');
        const bufferSec = document.getElementById('bufferSec');
        const canvas = document.getElementById('visualizer');
        const canvasCtx = canvas.getContext('2d');

        // Setup Visualizer Canvas Resize
        function resizeCanvas() {
            canvas.width = canvas.parentElement.clientWidth;
            canvas.height = canvas.parentElement.clientHeight;
        }
        window.addEventListener('resize', resizeCanvas);
        resizeCanvas();

        // Connect WebSocket
        function connectWS() {
            const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            const wsUrl = `${proto}//${window.location.host}/ws`;
            socket = new WebSocket(wsUrl);

            socket.onopen = () => {
                statusBadge.textContent = 'Connected';
                statusBadge.className = 'px-3 py-1 text-xs rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 font-medium transition-all duration-300';
            };

            socket.onmessage = (event) => {
                const data = JSON.parse(event.data);
                if (data.text) {
                    transcriptText.textContent = data.text;
                    transcriptText.className = 'text-xl text-white font-medium leading-relaxed';
                }
                if (data.buffer_duration !== undefined) {
                    bufferIndicator.classList.remove('hidden');
                    bufferSec.textContent = data.buffer_duration.toFixed(1);
                }
            };

            socket.onclose = () => {
                statusBadge.textContent = 'Disconnected';
                statusBadge.className = 'px-3 py-1 text-xs rounded-full bg-red-950 text-red-400 border border-red-800 font-medium transition-all duration-300';
                stopRecording();
            };

            socket.onerror = (err) => {
                console.error('WebSocket Error:', err);
            };
        }

        // Initialize connection on load
        connectWS();

        // Downsampling Helper Function
        function downsampleBuffer(buffer, inputSampleRate, outputSampleRate) {
            if (inputSampleRate === outputSampleRate) {
                return buffer;
            }
            const sampleRateRatio = inputSampleRate / outputSampleRate;
            const newLength = Math.round(buffer.length / sampleRateRatio);
            const result = new Float32Array(newLength);
            let offsetResult = 0;
            let offsetBuffer = 0;
            while (offsetResult < result.length) {
                const nextOffsetBuffer = Math.round((offsetResult + 1) * sampleRateRatio);
                let accum = 0, count = 0;
                for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
                    accum += buffer[i];
                    count++;
                }
                result[offsetResult] = count > 0 ? accum / count : 0;
                offsetResult++;
                offsetBuffer = nextOffsetBuffer;
            }
            return result;
        }

        async function startRecording() {
            if (!socket || socket.readyState !== WebSocket.OPEN) {
                connectWS();
                await new Promise(r => setTimeout(r, 500));
            }

            try {
                mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
                
                audioContext = new (window.AudioContext || window.webkitAudioContext)();
                sourceNode = audioContext.createMediaStreamSource(mediaStream);
                
                // Set up Analyser for Oscilloscope Visualizer
                analyserNode = audioContext.createAnalyser();
                analyserNode.fftSize = 2048;
                sourceNode.connect(analyserNode);
                drawOscilloscope();

                // Create ScriptProcessorNode with 4096 buffer size
                processorNode = audioContext.createScriptProcessor(4096, 1, 1);
                
                processorNode.onaudioprocess = (event) => {
                    if (socket && socket.readyState === WebSocket.OPEN) {
                        const inputData = event.inputBuffer.getChannelData(0);
                        const downsampled = downsampleBuffer(inputData, audioContext.sampleRate, 16000);
                        // Send binary buffer directly
                        socket.send(downsampled.buffer);
                    }
                };

                sourceNode.connect(processorNode);
                processorNode.connect(audioContext.destination);

                startBtn.disabled = true;
                startBtn.classList.add('opacity-50', 'cursor-not-allowed');
                stopBtn.disabled = false;
                recordingIndicator.classList.remove('hidden');
                recordingIndicator.classList.add('flex');
                
                if (transcriptText.textContent.startsWith('Your real-time transcription')) {
                    transcriptText.textContent = 'Listening...';
                    transcriptText.className = 'text-lg text-indigo-400 italic font-medium leading-relaxed';
                }
            } catch (err) {
                console.error('Error accessing microphone:', err);
                alert('Could not access your microphone. Please verify site permissions.');
            }
        }

        function stopRecording() {
            if (processorNode) {
                processorNode.disconnect();
                processorNode = null;
            }
            if (sourceNode) {
                sourceNode.disconnect();
                sourceNode = null;
            }
            if (mediaStream) {
                mediaStream.getTracks().forEach(track => track.stop());
                mediaStream = null;
            }
            if (audioContext) {
                audioContext.close();
                audioContext = null;
            }

            startBtn.disabled = false;
            startBtn.classList.remove('opacity-50', 'cursor-not-allowed');
            stopBtn.disabled = true;
            recordingIndicator.classList.add('hidden');
            recordingIndicator.classList.remove('flex');
            bufferIndicator.classList.add('hidden');
        }

        // Reset running inference buffer on backend
        resetBtn.onclick = () => {
            if (socket && socket.readyState === WebSocket.OPEN) {
                socket.send('reset');
                transcriptText.textContent = 'Your real-time transcription will appear here. Start speaking...';
                transcriptText.className = 'text-lg text-gray-400 italic leading-relaxed';
                bufferIndicator.classList.add('hidden');
            }
        };

        startBtn.onclick = startRecording;
        stopBtn.onclick = stopRecording;

        // Visualizer Drawing Function
        function drawOscilloscope() {
            if (!analyserNode) return;
            requestAnimationFrame(drawOscilloscope);

            const bufferLength = analyserNode.frequencyBinCount;
            const dataArray = new Uint8Array(bufferLength);
            analyserNode.getByteTimeDomainData(dataArray);

            canvasCtx.fillStyle = 'rgb(3, 7, 18)';
            canvasCtx.fillRect(0, 0, canvas.width, canvas.height);

            canvasCtx.lineWidth = 2;
            canvasCtx.strokeStyle = 'rgb(99, 102, 241)';
            canvasCtx.beginPath();

            const sliceWidth = canvas.width / bufferLength;
            let x = 0;

            for (let i = 0; i < bufferLength; i++) {
                const v = dataArray[i] / 128.0;
                const y = (v * canvas.height) / 2;

                if (i === 0) {
                    canvasCtx.moveTo(x, y);
                } else {
                    canvasCtx.lineTo(x, y);
                }

                x += sliceWidth;
            }

            canvasCtx.lineTo(canvas.width, canvas.height / 2);
            canvasCtx.stroke();
        }
    </script>
</body>
</html>
```

---

### Task 5: Verify Implementation and Run Sandbox

**Files:**
- None (In-place execution)

- [ ] **Step 1: Start the backend server**
  Launch the FastAPI dev server to verify all components compile, import, and serve correctly.

Run:
```bash
uv run uvicorn main:app --host 127.0.0.1 --port 8000
```
Expected: The server prints "Whisper model loaded successfully!" and hosts the site at `http://127.0.0.1:8000/`.

- [ ] **Step 2: Test audio transcription**
  Instruct the user to load the browser tab, grant microphone permissions, and perform realtime testing.
