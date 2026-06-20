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
