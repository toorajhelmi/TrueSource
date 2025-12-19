import React, { useState, useEffect, useRef, useCallback } from 'react';

import { Camera, Shield, Activity, Lock, AlertTriangle, Fingerprint, RefreshCw, Volume2, VolumeX } from 'lucide-react';



// --- TYPES ---

interface VideoBlock {

  id: number;

  timestamp: number;

  dataHash: string; // The hash of the video content

  prevHash: string; // The hash of the previous block (The Chain)

  signature: string; // The "Hardware" signature

  isTampered: boolean;

}



// --- CRYPTO SIMULATION HELPERS ---



// Simulating the "Secure Enclave" (TEE)

const generateHardwareKey = async () => {

  return await window.crypto.subtle.generateKey(

    {

      name: "ECDSA",

      namedCurve: "P-256",

    },

    true,

    ["sign", "verify"]

  );

};



// Calculating SHA-256 (Layer 2: C2PA Chaining)

const sha256 = async (message: string): Promise<string> => {

  const msgBuffer = new TextEncoder().encode(message);

  const hashBuffer = await window.crypto.subtle.digest('SHA-256', msgBuffer);

  const hashArray = Array.from(new Uint8Array(hashBuffer));

  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

};



// Signing Data (Layer 1: Attestation)

const signData = async (privateKey: CryptoKey, data: string): Promise<string> => {

  const encoder = new TextEncoder();

  const signature = await window.crypto.subtle.sign(

    {

      name: "ECDSA",

      hash: { name: "SHA-256" },

    },

    privateKey,

    encoder.encode(data)

  );

  return btoa(String.fromCharCode(...new Uint8Array(signature))).slice(0, 16) + "...";

};



// --- VOICE CLONING HELPERS ---
// Note: Web Speech API plays through system audio, not MediaStream
// For this demo, we mute the microphone and use TTS to speak the fake text



export default function TrueSourceDemo() {

  // --- STATE ---

  const [isRecording, setIsRecording] = useState(false);

  const [blocks, setBlocks] = useState<VideoBlock[]>([]);

  const [hardwareKey, setHardwareKey] = useState<CryptoKeyPair | null>(null);

  const [pulse, setPulse] = useState(0);

  const [tamperDetected, setTamperDetected] = useState(false);

  const [isInjectingThreat, setIsInjectingThreat] = useState(false);

  const [showInjectedVideo, setShowInjectedVideo] = useState(false);

  const [isUsingFakeAudio, setIsUsingFakeAudio] = useState(false);

  const [fakeAudioText, setFakeAudioText] = useState("This is a fake audio injection demonstration. I am saying something completely different from what you see.");

  const [backgroundReplaced, setBackgroundReplaced] = useState(false);

  

  const videoRef = useRef<HTMLVideoElement>(null);

  const c2paVideoRef = useRef<HTMLVideoElement>(null);

  const audioContextRef = useRef<AudioContext | null>(null);

  const micStreamRef = useRef<MediaStream | null>(null);

  const fakeAudioRef = useRef<HTMLAudioElement | null>(null);

  const blocksRef = useRef<VideoBlock[]>([]); // Ref to keep track inside interval



  // --- 1. INITIALIZE "HARDWARE" ---

  useEffect(() => {

    // Simulate booting up the Secure Enclave

    generateHardwareKey().then(setHardwareKey);

  }, []);



  // --- 2. PULSE SIMULATION (Layer 3) ---

  useEffect(() => {

    if (!isRecording) return;

    const interval = setInterval(() => {

      // Create a sine wave to simulate heart rate (60-100 BPM)

      setPulse(p => (p + 0.2) % (Math.PI * 2));

    }, 100);

    return () => clearInterval(interval);

  }, [isRecording]);



  // --- 3. STREAMING & CHAINING LOOP (Layer 2) ---

  useEffect(() => {

    if (!isRecording || !hardwareKey) return;



    const interval = setInterval(async () => {

      const id = blocksRef.current.length + 1;

      const timestamp = Date.now();

      

      // A. CAPTURE: Simulate grabbing a chunk of video bytes

      // Include background replacement status to detect tampering

      const tamperFlag = backgroundReplaced ? '_TAMPERED_BACKGROUND_REPLACED' : '';

      const rawVideoData = `FrameChunk_${id}_${Math.random()}${tamperFlag}`; 

      

      // B. HASH: Calculate content hash

      const dataHash = await sha256(rawVideoData);



      // C. CHAIN: Get hash of previous block (The "Blockchain" link)

      const prevBlock = blocksRef.current[blocksRef.current.length - 1];

      const prevHash = prevBlock ? await sha256(JSON.stringify(prevBlock)) : "GENESIS_BLOCK_0000";



      // D. SIGN: Sign the combined data with Private Hardware Key

      const payloadToSign = `${id}.${dataHash}.${prevHash}`;

      const signature = await signData(hardwareKey.privateKey, payloadToSign);



      const newBlock: VideoBlock = {

        id,

        timestamp,

        dataHash,

        prevHash,

        signature,

        isTampered: backgroundReplaced, // Mark as tampered if background replacement is enabled

      };



      // Update State

      blocksRef.current = [...blocksRef.current, newBlock];

      setBlocks([...blocksRef.current]);



      // Scroll to bottom of chain

      const chainContainer = document.getElementById("chain-container");

      if(chainContainer) chainContainer.scrollTop = chainContainer.scrollHeight;



    }, 2000); // New block every 2 seconds (Standard HLS segment duration)



    return () => clearInterval(interval);

  }, [isRecording, hardwareKey, backgroundReplaced]);





  // --- 4. VERIFICATION LOGIC ---

  const verifyChain = useCallback(async () => {

    // Re-calculate hashes to check for tampering

    let isChainValid = true;

    

    // Check for tampered blocks first

    const hasTamperedBlock = blocks.some(block => block.isTampered);

    if (hasTamperedBlock) {

      isChainValid = false;

    } else {

      // Check hash chain integrity

      for (let i = 1; i < blocks.length; i++) {

        const current = blocks[i];

        const previous = blocks[i-1];

        const calculatedPrevHash = await sha256(JSON.stringify(previous));

        

        if (current.prevHash !== calculatedPrevHash) {

          isChainValid = false;

          break;

        }

      }

    }

    setTamperDetected(!isChainValid);

  }, [blocks]);



  // Run verification every time blocks change

  useEffect(() => {

    if (blocks.length > 0) verifyChain();

  }, [blocks, verifyChain]);





  // --- 5. ATTACK SIMULATION ---

  const simulateAttack = async (indexToTamper: number) => {

    // Start showing injected video

    setIsInjectingThreat(true);

    setShowInjectedVideo(true);

    

    // Create a fake video stream with injected content (simulate with canvas)

    if (c2paVideoRef.current && videoRef.current) {

      const canvas = document.createElement('canvas');

      canvas.width = 640;

      canvas.height = 480;

      const ctx = canvas.getContext('2d');

      if (ctx) {

        let frameCount = 0;

        let animationFrameId: number;

        

        // Create an animated red warning pattern to simulate injected video

        const drawInjectedVideo = () => {

          frameCount++;

          // Animate background

          const brightness = 50 + Math.sin(frameCount * 0.1) * 30;

          ctx.fillStyle = `rgb(${brightness}, 0, 0)`;

          ctx.fillRect(0, 0, canvas.width, canvas.height);

          

          // Draw animated text

          const textAlpha = 0.8 + Math.sin(frameCount * 0.2) * 0.2;

          ctx.fillStyle = `rgba(255, 255, 255, ${textAlpha})`;

          ctx.font = 'bold 48px monospace';

          ctx.textAlign = 'center';

          ctx.textBaseline = 'middle';

          ctx.fillText('INJECTED', canvas.width / 2, canvas.height / 2 - 30);

          ctx.fillText('FRAME', canvas.width / 2, canvas.height / 2 + 30);

          

          // Draw warning overlay

          ctx.strokeStyle = `rgba(255, 0, 0, ${textAlpha})`;

          ctx.lineWidth = 5;

          ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

        };

        

        // Start animation loop

        const animate = () => {

          drawInjectedVideo();

          animationFrameId = requestAnimationFrame(animate);

        };

        

        animate();

        

        const stream = canvas.captureStream(30);

        c2paVideoRef.current.srcObject = stream;

        

        // Store animation frame ID for cleanup

        (c2paVideoRef.current as any).__animationFrameId = animationFrameId;

      }

    }

    

    // Show injected video for 3 seconds, then stop and show threat detection

    setTimeout(() => {

      setShowInjectedVideo(false);

      setIsInjectingThreat(false);

      

      // Stop animation

      if (c2paVideoRef.current && (c2paVideoRef.current as any).__animationFrameId) {

        cancelAnimationFrame((c2paVideoRef.current as any).__animationFrameId);

      }

      

      // Stop the injected video stream

      if (c2paVideoRef.current && c2paVideoRef.current.srcObject) {

        (c2paVideoRef.current.srcObject as MediaStream).getTracks().forEach(t => t.stop());

        // Restore original stream if still recording

        if (isRecording && videoRef.current && videoRef.current.srcObject) {

          c2paVideoRef.current.srcObject = videoRef.current.srcObject;

        } else {

          c2paVideoRef.current.srcObject = null;

        }

      }

      

      // Now inject the fake data into the block to trigger tamper detection

      const newBlocks = [...blocks];

      newBlocks[indexToTamper].dataHash = "INJECTED_FAKE_DATA_HASH"; 

      newBlocks[indexToTamper].isTampered = true;

      

      // Update ref and state

      blocksRef.current = newBlocks;

      setBlocks(newBlocks);

    }, 3000);

  };



  // --- HANDLERS ---

  const toggleRecording = async () => {

    if (isRecording) {

      setIsRecording(false);

      setIsUsingFakeAudio(false);

      

      if (videoRef.current && videoRef.current.srcObject) {

        (videoRef.current.srcObject as MediaStream).getTracks().forEach(t => t.stop());

      }

      if (c2paVideoRef.current && c2paVideoRef.current.srcObject) {

        (c2paVideoRef.current.srcObject as MediaStream).getTracks().forEach(t => t.stop());

      }

      if (micStreamRef.current) {

        micStreamRef.current.getTracks().forEach(t => t.stop());

        micStreamRef.current = null;

      }

      if (audioContextRef.current) {

        await audioContextRef.current.close();

        audioContextRef.current = null;

      }

    } else {

      try {

        // Request both video and audio

        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });

        micStreamRef.current = stream.clone();

        

        // Initialize audio context for mixing

        audioContextRef.current = new AudioContext();

        

        if (videoRef.current) {

          videoRef.current.srcObject = stream;

          if (videoRef.current.audioTracks) {

            // Mute original audio tracks if using fake audio

            stream.getAudioTracks().forEach(track => {

              track.enabled = !isUsingFakeAudio;

            });

          }

        }

        if (c2paVideoRef.current) {

          c2paVideoRef.current.srcObject = stream.clone();

        }

        

        // Reset chain

        blocksRef.current = [];

        setBlocks([]);

        setTamperDetected(false);

        setIsInjectingThreat(false);

        setShowInjectedVideo(false);

        setBackgroundReplaced(false);

        setIsRecording(true);

      } catch (err) {

        alert("Camera/microphone access denied. Please allow access to run demo.");

      }

    }

  };



  // Toggle fake audio injection

  const toggleFakeAudio = async () => {

    if (!isRecording || !videoRef.current || !videoRef.current.srcObject) return;

    

    const stream = videoRef.current.srcObject as MediaStream;

    const audioTracks = stream.getAudioTracks();

    

    if (!isUsingFakeAudio) {

      // Enable fake audio

      setIsUsingFakeAudio(true);

      

      // Mute real microphone audio tracks

      audioTracks.forEach(track => {

        track.enabled = false;

      });

      

      // Use Web Speech API to speak the fake text (plays through system audio)

      const synth = window.speechSynthesis;

      synth.cancel(); // Cancel any ongoing speech

      

      // Wait for voices to load if needed

      const speakWithVoice = () => {

        const voices = synth.getVoices();

        // Try to find a natural-sounding voice (prefer non-local voices which are often better)

        const preferredVoice = voices.find(v => v.lang.includes('en-US') && !v.localService) || 

                               voices.find(v => v.lang.includes('en') && !v.localService) || 

                               voices.find(v => v.lang.includes('en'));

        const utterance = new SpeechSynthesisUtterance(fakeAudioText);

        if (preferredVoice) {

          utterance.voice = preferredVoice;

        }

        utterance.rate = 0.95; // Slightly slower for more natural sound

        utterance.pitch = 1.0;

        utterance.volume = 1.0;

        

        // Speak the text

        synth.speak(utterance);

      };

      

      if (synth.getVoices().length === 0) {

        synth.addEventListener('voiceschanged', speakWithVoice, { once: true });

      } else {

        speakWithVoice();

      }

      

    } else {

      // Disable fake audio, restore real microphone

      setIsUsingFakeAudio(false);

      

      // Re-enable real microphone audio tracks

      audioTracks.forEach(track => {

        track.enabled = true;

      });

      

      // Stop any ongoing speech

      window.speechSynthesis.cancel();

    }

  };



  return (

    <div className="min-h-screen bg-slate-950 text-slate-200 p-6 font-mono">

      

      {/* HEADER */}

      <header className="mb-8 border-b border-slate-800 pb-4">

        <div className="flex justify-between items-center">

          <div>

            <div>
              <h1 className="text-xl font-bold text-white tracking-tighter">KLIPPD <span className="text-blue-500">Lab</span></h1>
              <h2 className="text-2xl font-bold text-blue-500 tracking-tighter">TRUESOURCE</h2>
            </div>

            <p className="text-sm text-slate-500">PROTOCOL SIMULATOR V1.0</p>

          </div>

          <div className="flex gap-4 text-xs">

            <StatusBadge label="LAYER 1: TEE" status={hardwareKey ? "active" : "pending"} />

            <StatusBadge label="LAYER 2: C2PA" status={isRecording ? "active" : "idle"} />

            <StatusBadge label="LAYER 3: BIO" status={isRecording ? "active" : "idle"} />

          </div>

        </div>

      </header>



      <main className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        

        {/* LEFT COLUMN: SOURCE & LIVENESS */}

        <div className="space-y-6">

          

          {/* VIEWPORT */}

          <div className="relative rounded-xl overflow-hidden border border-slate-700 bg-black aspect-video shadow-2xl">

            {/* Live Video Feed */}

            <div className="relative w-full h-full">
              <video 

                ref={videoRef} 

                autoPlay 

                playsInline 

                muted={!isUsingFakeAudio}

                className={`w-full h-full object-cover transition-all duration-300 ${tamperDetected ? 'opacity-50 grayscale' : ''}`} 

              />
              
              {/* Background replacement overlay - Red filter */}
              {backgroundReplaced && (
                <div className="absolute inset-0 pointer-events-none bg-red-600/60 mix-blend-multiply" />
              )}
              
              {backgroundReplaced && (
                <div className="absolute top-2 right-2 bg-red-500/80 backdrop-blur-sm px-2 py-1 rounded text-[10px] font-bold text-white border border-red-700">
                  BACKGROUND REPLACED
                </div>
              )}
            </div>

            

            {!isRecording && (

              <div className="absolute inset-0 flex items-center justify-center bg-slate-900/80">

                <button 

                  onClick={toggleRecording}

                  className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-6 py-3 rounded-full font-bold transition-all"

                >

                  <Camera size={20} /> INITIALIZE TRUST STREAM

                </button>

              </div>

            )}



            {/* OVERLAY: HUD */}

            {isRecording && (

              <div className="absolute inset-0 pointer-events-none p-4 flex flex-col justify-between">

                <div className="flex justify-between">

                  <div className="bg-black/50 backdrop-blur px-3 py-1 rounded text-xs text-green-400 flex items-center gap-2 border border-green-900">

                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />

                    SECURE ENCLAVE ACTIVE

                  </div>

                  <div className="bg-black/50 backdrop-blur px-3 py-1 rounded text-xs text-blue-400 border border-blue-900">

                    <Fingerprint size={12} className="inline mr-1"/>

                    ID: {hardwareKey ? '0x' + hardwareKey.publicKey.type.toUpperCase() : '...'}

                  </div>

                </div>



                {/* Layer 3: Pulse Viz */}

                <div className="bg-black/60 backdrop-blur border border-slate-700 rounded-lg p-3 w-48 self-end">

                   <div className="flex justify-between items-center mb-2">

                     <span className="text-[10px] text-slate-400 uppercase">Bio-Liveness (rPPG)</span>

                     <Activity size={14} className="text-pink-500" />

                   </div>

                   <div className="h-8 flex items-end gap-1">

                      {/* Fake Pulse Wave */}

                      {[...Array(10)].map((_, i) => (

                        <div 

                          key={i} 

                          className="w-1 bg-pink-500/80 rounded-t"

                          style={{

                            height: `${20 + Math.sin(pulse + i) * 15}px`,

                            opacity: tamperDetected ? 0.2 : 1

                          }}

                        />

                      ))}

                   </div>

                   <div className="text-right text-xs font-bold text-pink-400 mt-1">72 BPM</div>

                </div>

              </div>

            )}



            {/* TAMPER WARNING OVERLAY */}

            {tamperDetected && (

              <div className="absolute inset-0 z-50 flex items-center justify-center bg-red-900/90 backdrop-blur-sm animate-in fade-in zoom-in">

                 <div className="text-center">

                    <AlertTriangle size={64} className="text-white mx-auto mb-4" />

                    <h2 className="text-3xl font-black text-white">SYNTHETIC DETECTED</h2>

                    <p className="text-red-200">CHAIN OF CUSTODY BROKEN</p>

                    <button 

                      onClick={toggleRecording} 

                      className="mt-6 bg-white text-red-900 px-4 py-2 rounded font-bold hover:bg-gray-200"

                    >

                      <RefreshCw size={16} className="inline mr-2" /> RESET SYSTEM

                    </button>

                 </div>

              </div>

            )}

          </div>



          {/* CONTROLS */}

          <div className="space-y-4">

            {/* BACKGROUND REPLACEMENT CONTROLS */}

            <div className="bg-slate-900 rounded-xl p-6 border border-slate-800">

              <h3 className="text-sm font-bold text-slate-400 mb-4 flex items-center gap-2">

                <Camera size={16} /> BACKGROUND REPLACEMENT

              </h3>

              <p className="text-xs text-slate-500 mb-4">

                Replace or blur the background in real-time. This demonstrates visual manipulation of the video stream.

              </p>

              <div className="space-y-3">

                <button

                  onClick={() => setBackgroundReplaced(!backgroundReplaced)}

                  disabled={!isRecording || isInjectingThreat}

                  className={`w-full py-3 rounded-lg text-sm font-bold transition-all disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${

                    backgroundReplaced

                      ? 'bg-red-900/30 hover:bg-red-900/50 border border-red-900 text-red-400'

                      : 'bg-green-900/30 hover:bg-green-900/50 border border-green-900 text-green-400'

                  }`}

                >

                  {backgroundReplaced ? 'DISABLE BACKGROUND REPLACEMENT' : 'ENABLE BACKGROUND REPLACEMENT'}

                </button>

              </div>

            </div>



            {/* VOICE CLONING CONTROLS */}

            <div className="bg-slate-900 rounded-xl p-6 border border-slate-800">

              <h3 className="text-sm font-bold text-slate-400 mb-4 flex items-center gap-2">

                {isUsingFakeAudio ? <VolumeX size={16} className="text-red-400" /> : <Volume2 size={16} />} VOICE CLONING

              </h3>

              <p className="text-xs text-slate-500 mb-4">

                Inject fake audio using your tone. The video remains real, but the audio will be replaced with synthesized speech.

              </p>

              <div className="space-y-3">

                <textarea

                  value={fakeAudioText}

                  onChange={(e) => setFakeAudioText(e.target.value)}

                  placeholder="Enter text to be spoken in fake audio..."

                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-3 text-sm text-slate-200 placeholder-slate-500 resize-none focus:outline-none focus:border-blue-500"

                  rows={3}

                  disabled={!isRecording}

                />

                <button

                  onClick={toggleFakeAudio}

                  disabled={!isRecording || isInjectingThreat}

                  className={`w-full py-3 rounded-lg text-sm font-bold transition-all disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${

                    isUsingFakeAudio

                      ? 'bg-red-900/30 hover:bg-red-900/50 border border-red-900 text-red-400'

                      : 'bg-blue-900/30 hover:bg-blue-900/50 border border-blue-900 text-blue-400'

                  }`}

                >

                  {isUsingFakeAudio ? (

                    <>

                      <VolumeX size={16} /> DISABLE FAKE AUDIO

                    </>

                  ) : (

                    <>

                      <Volume2 size={16} /> ENABLE FAKE AUDIO

                    </>

                  )}

                </button>

              </div>

            </div>



            {/* THREAT SIMULATION CONTROLS */}

            <div className="bg-slate-900 rounded-xl p-6 border border-slate-800">

              <h3 className="text-sm font-bold text-slate-400 mb-4 flex items-center gap-2">

                <Shield size={16} /> THREAT SIMULATION

              </h3>

              <p className="text-xs text-slate-500 mb-4">

                Click a block in the chain (right) to verify its signature. 

                Click the button below to simulate a "Man-in-the-Middle" attack where an injector tries to swap a frame.

              </p>

              <div className="flex gap-4">

                <button 

                  disabled={blocks.length < 3 || tamperDetected || isInjectingThreat}

                  onClick={() => simulateAttack(Math.floor(blocks.length / 2))}

                  className="flex-1 bg-red-900/30 hover:bg-red-900/50 border border-red-900 text-red-400 py-3 rounded-lg text-sm font-bold transition-all disabled:opacity-30 disabled:cursor-not-allowed"

                >

                   {isInjectingThreat ? 'INJECTING THREAT...' : 'INJECT FAKE FRAME'}

                </button>

              </div>

            </div>

          </div>

        </div>



        {/* RIGHT COLUMN: THE CHAIN (LAYER 2) */}

        <div className="bg-slate-900 rounded-xl border border-slate-800 flex flex-col h-[600px]">

          <div className="p-4 border-b border-slate-800 bg-slate-950/50">

            <h3 className="text-sm font-bold text-slate-300 flex items-center gap-2">

              <Lock size={16} className="text-blue-500" /> 

              C2PA IMMUTABLE LEDGER

            </h3>

          </div>

          
          {/* STREAM VIDEO OUTPUT AT TOP */}
          <div className="relative rounded-lg overflow-hidden border border-slate-700 bg-black aspect-video m-4">
            <div className="relative w-full h-full">
              <video 
                ref={c2paVideoRef} 
                autoPlay 
                playsInline 
                muted 
                className={`w-full h-full object-cover transition-all duration-300 ${showInjectedVideo ? 'opacity-100' : isRecording ? 'opacity-100' : 'opacity-50'}`} 
              />
              
              {/* Background replacement overlay - Red filter */}
              {backgroundReplaced && !showInjectedVideo && (
                <div className="absolute inset-0 pointer-events-none bg-red-600/60 mix-blend-multiply" />
              )}
              
              {backgroundReplaced && !showInjectedVideo && (
                <div className="absolute top-2 right-2 bg-red-500/80 backdrop-blur-sm px-2 py-1 rounded text-[10px] font-bold text-white border border-red-700 z-10">
                  BACKGROUND REPLACED
                </div>
              )}
            </div>
            
            {/* Encryption Caption Overlay */}
            {isRecording && (
              <div className="absolute bottom-0 left-0 right-0 bg-black/70 backdrop-blur-sm px-3 py-2 border-t border-slate-700">
                <div className="flex items-center gap-2 text-xs">
                  <Lock size={12} className="text-green-400" />
                  <span className="text-green-400 font-bold">ENCRYPTED</span>
                  <span className="text-slate-400">•</span>
                  <span className="text-slate-300">AES-256-GCM</span>
                  {showInjectedVideo && (
                    <>
                      <span className="text-slate-400">•</span>
                      <span className="text-red-400 font-bold animate-pulse">THREAT INJECTION DETECTED</span>
                    </>
                  )}
                  {backgroundReplaced && !showInjectedVideo && (
                    <>
                      <span className="text-slate-400">•</span>
                      <span className="text-yellow-400 font-bold">VISUAL MANIPULATION ACTIVE</span>
                    </>
                  )}
                </div>
              </div>
            )}
            
            {!isRecording && !showInjectedVideo && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-900/60">
                <p className="text-xs text-slate-500">Stream will appear here</p>
              </div>
            )}
          </div>

          {/* BLOCKS SHOWN AT BOTTOM */}
          <div id="chain-container" className="flex-1 overflow-y-auto p-4 space-y-4 relative border-t border-slate-800">

             {blocks.length === 0 && (

               <div className="h-full flex flex-col items-center justify-center text-slate-600">

                 <Lock size={48} className="mb-4 opacity-20" />

                 <p className="text-sm">Waiting for hardware signature...</p>

               </div>

             )}



             {blocks.map((block, index) => {

               // Verify links visually

               const isBroken = tamperDetected && index >= blocks.findIndex(b => b.isTampered);

               

               return (

                 <div key={block.id} className="relative">

                    {/* Link Line */}

                    {index > 0 && (

                      <div className={`absolute left-6 -top-6 h-6 w-0.5 ${isBroken ? 'bg-red-500' : 'bg-blue-500/30'}`} />

                    )}

                    

                    {/* Block Card */}

                    <div className={`

                      relative p-4 rounded-lg border text-xs font-mono transition-all duration-500

                      ${block.isTampered 

                        ? 'bg-red-900/20 border-red-500 scale-105 shadow-[0_0_20px_rgba(220,38,38,0.3)]' 

                        : isBroken 

                          ? 'bg-slate-800/50 border-red-900/50 opacity-50' 

                          : 'bg-slate-800 border-slate-700 hover:border-blue-500/50'}

                    `}>

                      <div className="flex justify-between items-start mb-2">

                        <span className={`font-bold ${block.isTampered ? 'text-red-500' : 'text-blue-400'}`}>

                          BLOCK #{block.id.toString().padStart(4, '0')}

                        </span>

                        <span className="text-slate-500">{new Date(block.timestamp).toLocaleTimeString()}</span>

                      </div>

                      

                      <div className="grid grid-cols-[80px_1fr] gap-2 text-[10px] text-slate-400">

                        <span className="text-slate-500">PREV HASH:</span>

                        <span className={`truncate ${isBroken ? 'text-red-400' : ''}`}>{block.prevHash}</span>

                        

                        <span className="text-slate-500">DATA HASH:</span>

                        <span className="truncate text-slate-200">{block.dataHash}</span>

                        

                        <span className="text-slate-500">SIG (TEE):</span>

                        <span className="truncate text-green-600/70 font-bold">{block.signature}</span>

                      </div>



                      {block.isTampered && (

                         <div className="absolute -right-2 -top-2 bg-red-600 text-white px-2 py-0.5 rounded text-[10px] font-bold shadow-lg animate-bounce">

                           TAMPERED

                         </div>

                      )}

                    </div>

                 </div>

               )

             })}

          </div>

        </div>



      </main>

    </div>

  );

}



// Simple Helper Component for Badge

function StatusBadge({ label, status }: { label: string, status: 'active' | 'idle' | 'pending' }) {

  const colors = {

    active: "bg-green-500/20 text-green-400 border-green-500/30",

    idle: "bg-slate-800 text-slate-500 border-slate-700",

    pending: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30"

  };

  

  return (

    <div className={`px-2 py-1 rounded border text-[10px] font-bold ${colors[status]}`}>

      {label}

    </div>

  );

}

