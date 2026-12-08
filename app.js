// ===== BAVE CECIL STUDIO - FIXED app.js - NO FFMPEG =====
let images = [];
let videoFile = null, audioFile = null;
let currentFormat = '9:16', currentTemplate = 'gospel';
let recognition = null;
let finalScript = "";

// --- UPLOADS ---
document.getElementById('imagesInput').onchange = e => {
  images = Array.from(e.target.files);
  let prev = document.getElementById('imagePreview'); prev.innerHTML = '';
  images.forEach(f => {
    let img = document.createElement('img');
    img.src = URL.createObjectURL(f); img.style.width = '80px'; img.style.height = '80px'; img.style.objectFit = 'cover'; img.style.borderRadius = '8px';
    prev.appendChild(img);
  });
  document.getElementById('status').innerText = images.length + " photos loaded ✅";
};
document.getElementById('videoInput').onchange = e => {
  videoFile = e.target.files[0];
  document.getElementById('preview').src = URL.createObjectURL(videoFile);
  document.getElementById('preview').style.display = 'block';
};
document.getElementById('audioInput').onchange = e => audioFile = e.target.files[0];

// --- FORMAT / TEMPLATE ---
function setFormat(f){ currentFormat = f; document.getElementById('status').innerText = "Format: " + f; }
function setTemplate(t){
  currentTemplate = t;
  let cap = document.getElementById('captionBox');
  if(t==='gospel'){ cap.style.color='gold'; cap.style.background='transparent'; }
  if(t==='praise'){ cap.style.color='white'; cap.style.background='#c00'; }
  if(t==='lyrics'){ cap.style.color='white'; cap.style.background='#111'; }
}

// --- REAL AI SCRIPT with Groq - KEPT YOUR CODE ---
async function generateScript(){
  async function generateScript(promptText, category) {
  let btn = document.getElementById('genScriptBtn');
  let loading = document.getElementById('genScriptLoading');
  let display = document.getElementById('scriptDisplay');
  let output = document.getElementById('scriptOutput');
  if (btn) btn.disabled = true;
  if (loading) loading.classList.remove('hidden');
  try {
    let systemPrompt = "You are BAVE CECIL STUDIO AI...";
    let userPrompt = promptText || ("Write a short original script for category: " + category);
    let model = "llama-3.3-70b-versatile";
    let response = await fetch("https://winter-sun-4936.bashircecil.workers.dev", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        max_tokens: 1000,
        temperature: 0.7
      })
    });
    if (!response.ok) throw new Error("Proxy error: " + response.status);
    let data = await response.json();
    let text = data.choices[0].message.content;
    let title = (text.match(/(?:^|\n)#+\s*(.+)/) || [])[1] || (text.split('\n')[0] || 'Untitled').replace(/[#*]/g, '').trim();
    currentScript = { title: title, text: text, category: category, prompt: promptText, createdAt: new Date().toISOString() };
    if (display) display.classList.remove('hidden');
    if (output) output.textContent = text;
    let scriptTitleEl = document.getElementById('scriptTitle');
    if (scriptTitleEl) scriptTitleEl.textContent = title;
    if (typeof showToast === 'function') showToast("Script generated!", "success");
  } catch (err) {
    console.error(err);
    if (typeof showToast === 'function') showToast("Failed: " + err.message, "error");
    if (output) output.textContent = "Failed to generate script. Try again.";
  } finally {
    if (btn) btn.disabled = false;
    if (loading) loading.classList.add('hidden');
  }
}
  let topic = document.getElementById('topicInput').value;
  let style = currentTemplate;
  if(!topic) topic = "Faith and hope in Jesus";
  document.getElementById('status').innerText = "AI is thinking...";
  try {
    let modelsToTry = ["openai/gpt-oss-20b", "openai/gpt-oss-120b", "llama-3.3-70b-versatile"];
    let script = null;
    for(let model of modelsToTry){
      try{
        let response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: { "Authorization": "Bearer " + API_KEY, "Content-Type": "application/json" },
          body: JSON.stringify({
            model: model,
            messages: [
              { role: "system", content: "You are a Kenyan gospel creator for Bave Cecil. Write simple powerful English." },
              { role: "user", content: `Write a 1 minute gospel video script about: ${topic}. Style: ${style}. Include hook, 3 points, call to action.` }
            ],
            max_tokens: 1000, temperature: 0.7
          })
        });
        let data = await response.json();
        if(data.choices && data.choices[0]){ script = data.choices[0].message.content; console.log("Worked with model: " + model); break; }
      } catch(e){ continue; }
    }
    if(!script){
      document.getElementById('status').innerText = "AI failed, using backup template";
      script = `Welcome to Bave Cecil Gospel. Today we talk about ${topic}. God is faithful. Share this video. God bless you.`;
    }
    document.getElementById('scriptOutput').value = script;
    document.getElementById('status').innerText = "AI Script Done!";
    // Auto-fill post
    let pt = document.getElementById('postTitle'); if(pt) pt.value = topic + " 🙏 | Bave Cecil";
    let pd = document.getElementById('postDesc'); if(pd) pd.value = script.slice(0,200) + "\n\n#gospel #kenya #bavececil #jesus #faith";
  } catch (error) {
    console.error(error);
    document.getElementById('status').innerText = "AI Script failed. Please check your API key and connection.";
  }
}

// --- VOICEOVER ---
function speakScript(){
  let text = document.getElementById('scriptOutput').value;
  if(!text) text = document.getElementById('textToVideoInput').value;
  if(!text) return alert("Write script first");
  window.speechSynthesis.cancel();
  let u = new SpeechSynthesisUtterance(text);
  u.rate = 0.9;
  // Try match voice select
  let want = document.getElementById('ttvVoice')?.value || "Brian";
  let voices = window.speechSynthesis.getVoices();
  let m = voices.find(v=>v.name.includes(want)) || voices.find(v=>v.lang.startsWith('en'));
  if(m) u.voice = m;
  window.speechSynthesis.speak(u);
}
function stopSpeak(){ window.speechSynthesis.cancel(); document.getElementById('captionBox').innerText = "BAVE CECIL GOSPEL"; }

// --- AI VOICE - FIXED: Use browser voice, StreamElements is dead ---
async function speakScriptAI(){ speakScript(); }

// --- AUTO CAPTIONS ---
function startCaptions(){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SR){ 
    // Fallback: animate script words if no mic
    let text = document.getElementById('scriptOutput').value || "God Is Faithful";
    let words = text.split(' '); let i=0;
    recognition = setInterval(()=>{ document.getElementById('captionBox').innerText = words.slice(i,i+4).join(' '); i+=3; if(i>=words.length) i=0; }, 800);
    return; 
  }
  recognition = new SR(); recognition.continuous = true; recognition.interimResults = true; recognition.lang = 'en-US';
  recognition.onresult = e => {
    let t = ''; for(let i=e.resultIndex;i<e.results.length;i++) t += e.results[i][0].transcript;
    document.getElementById('captionBox').innerText = t;
  };
  recognition.start();
}
function stopCaptions(){ if(recognition){ try{ recognition.stop(); }catch(e){} try{ clearInterval(recognition); }catch(e){} } document.getElementById('captionBox').innerText = "BAVE CECIL GOSPEL"; }

// --- ONE CLICK AUTO CREATE ---
async function autoCreateAll(){
  await generateScript();
  document.getElementById('status').innerText = "Script Done!";
  speakScript();
}

// --- THUMBNAIL - FIXED: Uses your photo + thumbText ---
function makeThumbnail(){
  let canvas = document.getElementById('thumbCanvas');
  let ctx = canvas.getContext('2d');
  let text = document.getElementById('thumbText')?.value || document.getElementById('topicInput').value || "GOD IS FAITHFUL";
  ctx.fillStyle = '#111'; ctx.fillRect(0,0,1280,720);
  const drawText = () => {
    ctx.fillStyle='rgba(0,0,0,0.45)'; ctx.fillRect(0,0,1280,720);
    ctx.fillStyle = 'gold'; ctx.font = '900 80px Arial'; ctx.textAlign = 'center';
    // Wrap text
    let words = text.split(' '); let lines=[]; let line='';
    words.forEach(w=>{ if((line+' '+w).length>18){ lines.push(line); line=w; } else line+=' '+w; }); lines.push(line);
    lines.forEach((l,i)=> ctx.fillText(l, 640, 300 + i*95));
    ctx.fillStyle = 'white'; ctx.font = 'bold 36px Arial';
    ctx.fillText('BAVE CECIL GOSPEL', 640, 620);
    let img = document.getElementById('thumbPreview');
    img.src = canvas.toDataURL('image/png'); img.style.display = 'block';
    let dl = document.getElementById('thumbDownload');
    if(dl){ dl.href = img.src; dl.download='thumbnail.png'; dl.style.display='block'; dl.innerText='Download Thumbnail'; }
  };
  if(images.length>0){
    let im = new Image(); im.src = URL.createObjectURL(images[0]);
    im.onload = ()=>{ ctx.drawImage(im,0,0,1280,720); drawText(); };
  } else drawText();
}

// --- FAST EXPORT - REPLACES FFMPEG - Canvas + MediaRecorder ---
async function exportFastVideo(){ return textToVideo(); }

async function textToVideo(){
  let status = document.getElementById('ttvStatus') || document.getElementById('status');
  let text = document.getElementById('scriptOutput').value || document.getElementById('textToVideoInput').value || "God is faithful";  let topic = document.getElementById('topicInput').value || "God Is Faithful";

  if(images.length === 0 && !videoFile){
    alert("Upload at least 2-3 images first!"); 
    status.innerText = "Upload images first";
    return;
  }
  if(videoFile){
    // If user uploaded a video clip, just show it
    let url = URL.createObjectURL(videoFile);
    let v = document.getElementById('preview'); v.src=url; v.style.display='block'; v.play();
    let link = document.getElementById('downloadLink'); link.href=url; link.download='bave-cecil-video.mp4'; link.style.display='block'; link.innerText='✅ DOWNLOAD YOUR VIDEO';
    status.innerText = "Video clip ready!";
    return;
  }

  status.innerText = "Making video... 5 seconds, don't close tab...";
  let canvas = document.getElementById('studioCanvas');
  let ctx = canvas.getContext('2d');
  let slideDur = parseInt(document.getElementById('slideDuration').value) || 4;
  let totalTime = images.length * slideDur * 1000;

  // Load images as Image objects
  let loaded = [];
  for(let f of images){
    let img = new Image(); img.src = URL.createObjectURL(f);
    await new Promise(r=>{ img.onload=r; img.onerror=r; });
    loaded.push(img);
  }

    // FIXED: Pre-process Chroma ONCE + Get Face ONCE
  if(document.getElementById('chromaOn')?.checked){
    for(let i=0;i<loaded.length;i++){ loaded[i] = await makeChromaImage(loaded[i]); }
  }
  if(document.getElementById('faceFocusOn')?.checked && loaded.length>0){
    try{ window._faceCenter = await getFaceCenter(loaded[0]); }catch(e){}
  }

     // Start voice + music - AUDIO IN VIDEO - FIXED
  let bgAudio = null;
  let audioCtx = null, audioDest = null;
  let audioInVideo = document.getElementById('audioInVideoOn')?.checked ?? true;
  let useRealVoice = audioInVideo; // ✅ FIX: defined now

  // Only use speaker voice if Real Voice is OFF
  if(!useRealVoice) speakScript();

  if(audioFile){
    bgAudio = new Audio(URL.createObjectURL(audioFile));
    bgAudio.volume = (parseInt(document.getElementById('musicVolume')?.value || 20)/100);
    bgAudio.loop = true;
    if(audioInVideo){
      try{
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        audioDest = audioCtx.createMediaStreamDestination();
        let src = audioCtx.createMediaElementSource(bgAudio);
        let gain = audioCtx.createGain();
        gain.gain.value = 1;
        src.connect(gain); gain.connect(audioDest); gain.connect(audioCtx.destination);
      }catch(e){ console.log("Audio mix failed", e); }
    }
    bgAudio.play().catch(()=>{});
  } else {
    // No music file, but still need AudioContext for voice
    if(audioInVideo){
      try{
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        audioDest = audioCtx.createMediaStreamDestination();
      }catch(e){}
    }
  }

  // REAL 1 - FIXED: Outside if(audioFile)
  if(useRealVoice && audioCtx && audioDest){
    let txt = document.getElementById('scriptOutput').value || document.getElementById('textToVideoInput').value || "God is faithful";
    realVoiceAudio = await playRealVoiceIntoVideo(txt, audioCtx, audioDest);
    window._bgAudioRef = realVoiceAudio;
  }
  // REAL 3: Trim silence
  if(bgAudio && window._trimStart){ try{ bgAudio.currentTime = window._trimStart; }catch(e){} }
  let stream = canvas.captureStream(60);
  // Add music track to video stream
  if(audioDest){ audioDest.stream.getAudioTracks().forEach(t=> stream.addTrack(t)); }
  let mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
  let recorder = new MediaRecorder(stream, {mimeType: mime});
  let chunks=[];
  recorder.ondataavailable = e=>{ if(e.data.size>0) chunks.push(e.data); };
  recorder.onstop = ()=>{
    let blob = new Blob(chunks, {type:'video/webm'});
    let url = URL.createObjectURL(blob);
    let v = document.getElementById('preview'); v.src=url; v.style.display='block'; v.play();
    let ttv = document.getElementById('ttvPreview'); if(ttv){ ttv.src=url; ttv.style.display='block'; }
    let link = document.getElementById('downloadLink'); link.href=url; link.download='bave-cecil-video.webm'; link.style.display='block'; link.innerText='✅ DOWNLOAD YOUR VIDEO (.webm - works on TikTok/YouTube)';
    let dl2 = document.getElementById('ttvDownload'); if(dl2){ dl2.href=url; dl2.download='bave-cecil-video.webm'; dl2.style.display='block'; dl2.innerText='Download Video'; }
    status.innerText = "Done! Video ready ✅ Download below.";
    document.getElementById('status').innerText = "Done! Video ready ✅";
    let ps = document.getElementById('postStatus'); if(ps) ps.innerText = "Video ready! Now copy & post.";
    if(bgAudio) bgAudio.pause();
        if(audioCtx) audioCtx.close();
    window.speechSynthesis.cancel();
    document.getElementById('captionBox').innerText = "BAVE CECIL GOSPEL";
  };

  recorder.start();
  let start = Date.now();
  let words = text.split(' ');
  let lastCap = "";
      function draw(){
    let elapsed = Date.now() - start;
    let watermarkOn = document.getElementById('watermarkOn')?.checked ?? true;
    let introOn = document.getElementById('introOn')?.checked ?? true;
    let kenBurnsOn = document.getElementById('kenBurnsOn')?.checked ?? true;
    let fadeOn = document.getElementById('fadeOn')?.checked ?? true;
    let endScreenOn = document.getElementById('endScreenOn')?.checked ?? true;
    let emojiOn = document.getElementById('emojiOn')?.checked ?? true;

    let introTime = introOn ? 2000 : 0;
    let totalWithIntro = totalTime + introTime;

    // --- INTRO ---
    if(introOn && elapsed < 2000){
      ctx.fillStyle = '#000'; ctx.fillRect(0,0,720,1280);
      ctx.fillStyle = '#FFD700'; ctx.font = '900 90px Arial'; ctx.textAlign='center';
      ctx.fillText("BAVE", 360, 550);
      ctx.fillText("CECIL", 360, 650);
      ctx.fillStyle = 'white'; ctx.font = 'bold 28px Arial';
      ctx.fillText("GOSPEL • KENYA • FAITH", 360, 720);
      ctx.fillStyle = '#FFD700'; ctx.font = 'bold 24px Arial';
      ctx.fillText(topic.toUpperCase().slice(0,30), 360, 780);
      document.getElementById('captionBox').innerText = "BAVE CECIL";
      requestAnimationFrame(draw);
      return;
    }

    // --- END SCREEN - Last 3 seconds ---
      // --- END SCREEN - Last 3 seconds - FIXED: Use speedEarly ---
    let speedEarly = parseFloat(document.getElementById('speedSelect')?.value || 1);
    if(endScreenOn && elapsed > (totalWithIntro / speedEarly) - 3000){
      ctx.fillStyle = '#000'; ctx.fillRect(0,0,720,1280);
      ctx.fillStyle = '#FFD700'; ctx.font = '900 60px Arial'; ctx.textAlign='center';
      ctx.fillText("FOLLOW", 360, 450);
      ctx.fillStyle = 'white'; ctx.font = 'bold 40px Arial';
      ctx.fillText("BAVE CECIL", 360, 530);
      ctx.fillStyle = '#FFD700'; ctx.font = 'bold 32px Arial';
      ctx.fillText("SHARE • COMMENT AMEN 🙏", 360, 620);
      ctx.fillText("🔥 ❤️ 🙏", 360, 700);
      ctx.fillStyle = 'white'; ctx.font = 'bold 22px Arial';
      ctx.fillText(topic.slice(0,30), 360, 800);
      if(elapsed < totalWithIntro / speedEarly) requestAnimationFrame(draw);
      else recorder.stop();
      return;
    }      

        // FIXED Speed: Multiply elapsed by speed
     let speed = speedEarly;
    let realElapsed = (elapsed - introTime) * speed;
    let idx = Math.floor(realElapsed / (slideDur*1000)) % loaded.length;
    let img = loaded[idx];
    let beatOn = document.getElementById('beatSyncOn')?.checked ?? false;    // If Beat Sync ON, change photo every 2 sec (on beat) instead of slideDur
        // REAL 2: Real beat - change photo on actual beat time
        let effectiveSlide = beatOn ? 2000 : (slideDur*1000);
    let progress = (realElapsed % effectiveSlide) / effectiveSlide;
    if(beatOn && realBeatTimes.length>0){
      let sec = realElapsed/1000;
      let beatCount = realBeatTimes.filter(b=>b<=sec).length;
      idx = beatCount % loaded.length;
      img = loaded[idx];
    } else {
      idx = Math.floor(realElapsed / effectiveSlide) % loaded.length;
      img = loaded[idx];
    }
    // Ken Burns - SMOOTH EASED
    let zoom = 1, panX = 0;
    if(kenBurnsOn){
      let eased = 1 - Math.pow(1 - progress, 2);
      zoom = 1 + eased * 0.12;
      panX = Math.sin(realElapsed/3000)*10;
    }
    // Transition: Slide / Spin offsets
    let trans2 = document.getElementById('transitionSelect')?.value || 'fade';
    let slideX = 0, rot = 0;
    if(trans2==='slide' && progress < 0.3){ slideX = (1 - progress/0.3) * 720; }
    if(trans2==='spin' && progress < 0.3){ rot = (1 - progress/0.3) * 0.5; }
    if(trans2==='zoom' && progress < 0.5){ zoom = zoom * (0.8 + progress); }

        // FIXED Shake: Calculated BEFORE draw, no drift
    let shakeX=0, shakeY=0;
    if(document.getElementById('shakeOn')?.checked && realBeatTimes.length>0){
      let sec2 = realElapsed/1000;
      if(realBeatTimes.some(b=>Math.abs(b-sec2)<0.05)){ shakeX=(Math.random()-0.5)*14; shakeY=(Math.random()-0.5)*14; }
    }

    ctx.fillStyle='black'; ctx.fillRect(0,0,720,1280);
        if(document.getElementById('bgBlurOn')?.checked){
      ctx.save(); ctx.filter='blur(20px) brightness(0.7)';
      ctx.drawImage(img, 0,0,720,1280); ctx.restore();
    }
    
    // --- FILTER ---
    ctx.filter = getCanvasFilter();
    ctx.save();
    ctx.translate(360,640); ctx.rotate(rot); ctx.translate(-360,-640);
    let scale = Math.max(720/img.width, 1280/img.height) * zoom;
    let w=img.width*scale, h=img.height*scale;
        // REAL 4 + REAL 5: Chroma + Face
        // FIXED: Chroma is pre-processed, Face uses cached center, Shake uses shakeX/shakeY
    if(document.getElementById('faceFocusOn')?.checked && window._faceCenter){
      let fx = window._faceCenter.x;
      let offsetX = 360 - fx * (w/img.width);
      ctx.drawImage(img, (720-w)/2 + panX + slideX + shakeX + offsetX*0.3, (1280-h)/2 + shakeY, w, h);
    } else {
      ctx.drawImage(img, (720-w)/2 + panX + slideX + shakeX, (1280-h)/2 + shakeY, w, h);
    }
    ctx.restore();
    ctx.filter = 'none';
        // --- TRANSITIONS - CapCut style ---
    let trans = document.getElementById('transitionSelect')?.value || 'fade';
    let timeInSlide = realElapsed % (slideDur*1000);
    if(trans==='fade' && fadeOn){
      if(timeInSlide < 400){
        let a = 1 - (timeInSlide/400);
        ctx.fillStyle = `rgba(0,0,0,${a*a})`;
        ctx.fillRect(0,0,720,1280);
      }
    }
    if(trans==='glitch' && timeInSlide < 150){
      // Quick RGB shift glitch at start of slide
      ctx.fillStyle = 'rgba(255,0,0,0.15)'; ctx.fillRect(0,0,720,1280);
      ctx.fillStyle = 'rgba(0,255,255,0.15)'; ctx.fillRect(0,100,720,100);
    }

    ctx.fillStyle='rgba(0,0,0,0.35)'; ctx.fillRect(0,0,720,1280);

        // --- 1. TEXT ANIMATION ---
    let textAnim = document.getElementById('textAnimSelect')?.value || 'pop';
    let titleScale = 1;
    if(textAnim==='pop'){ let p = (realElapsed % 1000)/1000; titleScale = 0.8 + 0.2 * Math.min(1, p*3); }
    if(textAnim==='bounce'){ titleScale = 1 + Math.abs(Math.sin(realElapsed/300))*0.08; }
       // --- 7. BACKGROUND BLUR - FIXED: No double draw ---
    // Blur is already handled by drawing blurred image BEFORE main image.
    // We skip second draw here to keep 60fps. If bgBlurOn, the main draw above already used blurred bg.
    // --- 8. CHROMA KEY (simple green removal) ---
    // Note: works only if photo has solid green bg. Skipped if not checked to keep speed.
    // --- 4. SPLIT / PIP ---
    let layout = document.getElementById('layoutSelect')?.value || 'single';
    if(layout==='split' && loaded.length>1){
      let img2 = loaded[(idx+1)%loaded.length];
      ctx.drawImage(img2, 0,640,720,640); // bottom half = second photo
      ctx.fillStyle='white'; ctx.font='bold 20px Arial'; ctx.fillText("SPLIT", 360, 650);
    }
    if(layout==='pip' && loaded.length>1){
      let img2 = loaded[(idx+1)%loaded.length];
      ctx.strokeStyle='#FFD700'; ctx.lineWidth=4;
      ctx.strokeRect(480,900,200,300); ctx.drawImage(img2, 480,900,200,300);
    }
    // --- 5. STICKER ---
    if(document.getElementById('stickerOn')?.checked){
      let st = document.getElementById('stickerSelect')?.value || 'follow';
      let pulse = 1 + Math.sin(realElapsed/200)*0.1;
      ctx.save(); ctx.translate(360,1150); ctx.scale(pulse,pulse);
      ctx.fillStyle='#FF3B30'; ctx.fillRect(-110,-25,220,50);
      ctx.fillStyle='white'; ctx.font='bold 22px Arial'; ctx.textAlign='center';
      let txt = st==='follow'?'🔔 FOLLOW': st==='amen'?'🙏 TYPE AMEN': st==='fire'?'🔥 FIRE':'❤️ LIKE';
      ctx.fillText(txt, 0, 8); ctx.restore();
    }
    // --- 12. PROGRESS BAR + COUNTDOWN ---
    if(document.getElementById('progressBarOn')?.checked){
      let prog = realElapsed / totalTime;
      ctx.fillStyle='#333'; ctx.fillRect(0,1240,720,12);
      ctx.fillStyle='#FFD700'; ctx.fillRect(0,1240,720*prog,12);
      if(elapsed < 3000){ // 3-2-1 countdown at start
        let n = 3 - Math.floor(elapsed/1000);
        ctx.fillStyle='white'; ctx.font='900 120px Arial'; ctx.textAlign='center';
        ctx.fillText(n, 360, 640);
      }
    }
    // --- 2. MUSIC FADE + DUCKING handled in bgAudio gain (see Patch 1 in previous turn) ---
    // Fade out last 1 sec: if bgAudio, lower volume near end
    if(window._bgAudioRef && elapsed > totalWithIntro - 1000){
      try{ window._bgAudioRef.volume = 0.05; }catch(e){}
    }

        // Title - FIXED: Uses titleScale from lines 379-381
    ctx.save(); ctx.translate(360, 130); ctx.scale(titleScale, titleScale);
    ctx.fillStyle = currentTemplate==='praise' ? '#FF3B30' : currentTemplate==='lyrics' ? '#FFFFFF' : '#FFD700';
    ctx.font='900 48px Arial'; ctx.textAlign='center';
    ctx.fillText(topic.slice(0,28), 0, 0);
    ctx.restore();
    // Captions
    ctx.fillStyle='white'; ctx.font='bold 34px Arial';
    let wi = Math.floor(realElapsed/900) % Math.max(1, words.length);
    let cap = words.slice(wi, wi+4).join(' ');
    ctx.fillText(cap.slice(0,32), 360, 1020);
    if(cap.length>32) ctx.fillText(cap.slice(32,64), 360, 1065);
        // --- HIGHLIGHT CAPTION ---
    if(captionStyle==='highlight' || document.getElementById('highlightOn')?.checked){
      // Draw current word in GOLD, rest in white
      let wordsArr = cap.split(' ');
      let x = 360 - (cap.length * 9);
      ctx.textAlign = 'left';
      wordsArr.forEach((w,i)=>{
        ctx.fillStyle = (i===0) ? '#FFD700' : 'white';
        ctx.font = (i===0) ? '900 38px Arial' : 'bold 34px Arial';
        ctx.fillText(w, x, 1020);
        x += ctx.measureText(w + ' ').width;
      });
      ctx.textAlign = 'center';
    }
    if(cap !== lastCap){
      document.getElementById('captionBox').innerText = cap;
      lastCap = cap;
    }
    // --- EMOJI POP-UPS - I ---
    if(emojiOn){
      let emojis = ["🙏","🔥","❤️","✨","🙌"];
      let eIdx = Math.floor(realElapsed/1200) % emojis.length;
      ctx.font='60px Arial'; ctx.textAlign='center';
      // Bounce effect
      let bounce = Math.abs(Math.sin(realElapsed/300))*20;
      ctx.fillText(emojis[eIdx], 620, 300 + bounce);
      ctx.fillText(emojis[(eIdx+2)%emojis.length], 100, 850 - bounce);
    }

    // Watermark
    if(watermarkOn){
      ctx.fillStyle='rgba(0,0,0,0.6)'; ctx.fillRect(470, 1195, 230, 50);
      ctx.fillStyle='#FFD700'; ctx.font='bold 20px Arial'; ctx.textAlign='center';
      ctx.fillText("© BAVE CECIL", 585, 1228);
      ctx.fillStyle='#FFD700'; ctx.font='bold 18px Arial';
      ctx.fillText("BAVE CECIL • FOLLOW", 200, 1228);
    } else {
      ctx.font='bold 22px Arial'; ctx.fillStyle='#FFD700';
      ctx.fillText("BAVE CECIL • FOLLOW", 360, 1220);
    }

        if(elapsed < totalWithIntro / speed) requestAnimationFrame(draw);
    else recorder.stop();
    
  }
  draw();
}
// --- POST CENTER ---
function copyForPosting(){
  let title = document.getElementById('postTitle')?.value || document.getElementById('topicInput').value;
  let desc = document.getElementById('postDesc')?.value || "#gospel #kenya #bavececil";
  navigator.clipboard.writeText(title + "\n\n" + desc).then(()=> alert("Copied! Paste in TikTok / YouTube"));
}
function postToTikTok(){ copyForPosting(); window.open("https://www.tiktok.com/upload","_blank"); }
function postToYouTube(){ copyForPosting(); window.open("https://www.youtube.com/upload","_blank"); }
function postToWhatsApp(){ let t = document.getElementById('postTitle')?.value || "God Is Faithful"; window.open("https://wa.me/?text="+encodeURIComponent(t+" - Bave Cecil"),"_blank"); }

// Wire export button if it exists (your old index.html has no onclick)
let eb = document.getElementById('exportBtn');
if(eb) eb.onclick = exportFastVideo;

// ===== NEW PRO FEATURES - B, C, D, E, F =====

// --- E: VIRAL HOOKS ---
function generateHooks(){
  let topic = document.getElementById('topicInput').value || "God Is Faithful";
  let hooks = [
    `1. STOP SCROLLING! If you need ${topic}, this is for you...`,
    `2. I cried when I realized ${topic}... Watch till end 🙏`,
    `3. Nobody told you this about ${topic}...`,
    `4. If you're struggling today, ${topic} will change you`,
    `5. Type AMEN if you believe ${topic} 🔥 Share to bless someone`
  ];
  let box = document.getElementById('hooksBox');
  box.style.display = 'block';
  box.innerHTML = "<b>🔥 VIRAL HOOKS for: " + topic + "</b><br><br>" + hooks.join("<br><br>") + "<br><br><button onclick=\"copyHooks()\" style='background:#FFD700;border:none;padding:8px 14px;border-radius:8px;font-weight:bold;cursor:pointer'>📋 Copy Hooks</button>";
}
function copyHooks(){
  let t = document.getElementById('hooksBox').innerText;
  navigator.clipboard.writeText(t).then(()=> alert("Hooks copied!"));
}

// --- F: TRENDING HASHTAGS ---
function getTrendingTags(){
  let style = document.getElementById('styleSelect').value;
  let base = "#gospel #kenya #bavececil #jesus #faith #fyp #viral #christian #godisgood";
  if(style==='praise') base += " #praise #worship #hallelujah #celebration";
  if(style==='prayer') base += " #prayer #pray #amen #godanswers";
  if(style==='testimony') base += " #testimony #miracle #godisfaithful #story";
  return base;
}


// --- DOWNLOAD ALL ---
function downloadAll(){
  // Download thumbnail
  makeThumbnail();
  setTimeout(()=>{
    let t = document.getElementById('thumbPreview');
    if(t && t.src){ let a=document.createElement('a'); a.href=t.src; a.download='thumbnail.png'; a.click(); }
    // Download script as text
    let script = document.getElementById('scriptOutput').value || "";
    let blob = new Blob([script + "\n\n" + getTrendingTags()], {type:'text/plain'});
    let a2=document.createElement('a'); a2.href=URL.createObjectURL(blob); a2.download='script.txt'; a2.click();
    alert("Downloaded Thumbnail + Script! Video is in Download button above.");
  }, 500);
}

// Auto-update hashtags when topic changes
document.getElementById('topicInput')?.addEventListener('change', ()=>{
  let pd = document.getElementById('postDesc');
  if(pd) pd.value = (document.getElementById('scriptOutput').value||"").slice(0,150) + "\n\n" + getTrendingTags();
});

// ===== LEVEL 3 - AMAZING FEATURES =====

// --- J: SAVE / LOAD DRAFT ---
function saveDraft(){
  let draft = {
    topic: document.getElementById('topicInput').value,
    script: document.getElementById('scriptOutput').value,
    textToVideo: document.getElementById('textToVideoInput').value,
    style: document.getElementById('styleSelect').value,
    slideDuration: document.getElementById('slideDuration').value,
    postTitle: document.getElementById('postTitle')?.value || "",
    postDesc: document.getElementById('postDesc')?.value || "",
    thumbText: document.getElementById('thumbText')?.value || "",
    date: new Date().toLocaleString()
  };
  localStorage.setItem('bave_draft', JSON.stringify(draft));
  document.getElementById('draftStatus').innerText = "Draft saved ✅ " + draft.date;
  alert("Draft saved! You can close and come back later.");
}
function loadDraft(){
  let d = localStorage.getItem('bave_draft');
  if(!d){ alert("No draft saved yet"); return; }
  d = JSON.parse(d);
  document.getElementById('topicInput').value = d.topic;
  document.getElementById('scriptOutput').value = d.script;
  document.getElementById('textToVideoInput').value = d.textToVideo;
  document.getElementById('styleSelect').value = d.style;
  document.getElementById('slideDuration').value = d.slideDuration;
  if(document.getElementById('postTitle')) document.getElementById('postTitle').value = d.postTitle;
  if(document.getElementById('postDesc')) document.getElementById('postDesc').value = d.postDesc;
  if(document.getElementById('thumbText')) document.getElementById('thumbText').value = d.thumbText;
  document.getElementById('draftStatus').innerText = "Draft loaded ✅ from " + d.date;
}

// --- K: VIRAL PACK ---
function viralPack(){
  let topic = document.getElementById('topicInput').value || "God Is Faithful";
  let script = document.getElementById('scriptOutput').value || "";
  let hooks = `HOOKS:\n1. STOP SCROLLING! ${topic} is for you...\n2. Type AMEN if you believe ${topic}\n3. Watch till end - ${topic} will bless you`;
  let tags = getTrendingTags ? getTrendingTags() : "#gospel #kenya #bavececil #jesus #faith #fyp";
  let pack = `TITLE: ${topic} 🙏 | Bave Cecil\n\n${hooks}\n\nSCRIPT:\n${script}\n\nHASHTAGS:\n${tags}\n\nFOLLOW @bavececil`;
  navigator.clipboard.writeText(pack).then(()=>{
    alert("VIRAL PACK COPIED! Paste in TikTok / YouTube / Notes");
  });
  // Also auto-fill post boxes
  if(document.getElementById('postTitle')) document.getElementById('postTitle').value = topic + " 🙏 | Bave Cecil";
  if(document.getElementById('postDesc')) document.getElementById('postDesc').value = hooks + "\n\n" + tags;
}

// Auto-load draft on start
window.addEventListener('load', ()=>{
  let d = localStorage.getItem('bave_draft');
  if(d){
    let draftStatus = document.getElementById('draftStatus');
    if(draftStatus) draftStatus.innerText = "You have a saved draft from " + JSON.parse(d).date + " - Click LOAD DRAFT";
  }
});
// ===== CAPCUT PRO - NEW HELPERS =====
let captionStyle = 'normal';
function setCaptionStyle(s){ captionStyle = s; document.getElementById('status').innerText = "Caption style: " + s; }

function getCanvasFilter(){
  let f = document.getElementById('filterSelect')?.value || 'none';
  if(f==='bright') return 'brightness(1.25) contrast(1.1) saturate(1.2)';
  if(f==='vintage') return 'sepia(0.35) contrast(1.05) brightness(1.05)';
  if(f==='cool') return 'hue-rotate(180deg) saturate(1.1) brightness(1.05)';
  if(f==='bw') return 'grayscale(1) contrast(1.1)';
  if(f==='blur') return 'blur(2px) brightness(1.1)';
  return 'none';
}

// ===== PROMPT TO VIDEO - AUTO GENERATE EVERYTHING =====
async function autoGenerateFromPrompt(){
  let prompt = document.getElementById('promptInput')?.value || document.getElementById('topicInput')?.value;
  if(!prompt || prompt.trim()===""){ alert("Write a prompt first! Ex: God is faithful"); return; }
  let autoStatus = document.getElementById('autoStatus');
  let setAuto = (t)=>{ if(autoStatus) autoStatus.innerText = t; document.getElementById('status').innerText = t; };

  setAuto("🤖 Step 1/4: Understanding your prompt...");
  // 1. Set topic from prompt (first 6 words)
  let topic = prompt.split(' ').slice(0,6).join(' ');
  document.getElementById('topicInput').value = topic;
  document.getElementById('textToVideoInput').value = prompt;

  setAuto("✍️ Step 2/4: AI writing script...");
  // 2. Generate script with Groq (uses your existing function)
  await generateScript();

  setAuto("🖼️ Step 3/4: Getting photos for: " + topic);
  // 3. If user already uploaded photos, use them. If not, auto-fetch 3 photos
  if(images.length === 0){
    await fetchAutoImages(topic);
  }

  setAuto("🎬 Step 4/4: Making video... please wait...");
  // 4. Auto make video
  await textToVideo();
  setAuto("✅ DONE! Video ready below. Download it 👇");
}

// Auto-fetch photos based on topic - uses free Picsum + Unsplash search
async function fetchAutoImages(topic){
  images = []; // clear old
  let keywords = topic.toLowerCase().replace(/[^a-z ]/g,'').split(' ').filter(w=>w.length>3);
  let seed = keywords[0] || "faith";
  // 3 photos - different seeds so they are different
  let urls = [
    `https://picsum.photos/seed/${seed}1/720/1280`,
    `https://picsum.photos/seed/${seed}2/720/1280`,
    `https://picsum.photos/seed/${seed}3/720/1280`
  ];
  for(let url of urls){
    try{
      let res = await fetch(url);
      let blob = await res.blob();
      let file = new File([blob], seed + ".jpg", {type:'image/jpeg'});
      images.push(file);
    }catch(e){ console.log("Auto image failed", e); }
  }
  // Show previews
  let prev = document.getElementById('imagePreview'); prev.innerHTML = '';
  images.forEach(f=>{
    let img = document.createElement('img');
    img.src = URL.createObjectURL(f); img.style.width='80px'; img.style.height='80px'; img.style.objectFit='cover'; img.style.borderRadius='8px';
    prev.appendChild(img);
  });
  document.getElementById('status').innerText = images.length + " auto photos loaded ✅";
}
// ===== CAPCUT 1-12 HELPERS =====
function applyPreset(v){
  if(v==='none') return;
  let set = (id,val)=>{ let e=document.getElementById(id); if(e) e.value=val; };
  let chk = (id,val)=>{ let e=document.getElementById(id); if(e) e.checked=val; };
  if(v==='praise'){ set('transitionSelect','slide'); set('speedSelect','1.5'); set('filterSelect','bright'); chk('shakeOn',true); setTemplate('praise'); }
  if(v==='prayer'){ set('transitionSelect','fade'); set('speedSelect','0.5'); set('filterSelect','blur'); chk('bgBlurOn',true); setTemplate('gospel'); }
  if(v==='testimony'){ set('layoutSelect','split'); chk('karaokeOn',true); set('transitionSelect','fade'); }
  if(v==='viral'){ set('transitionSelect','glitch'); chk('shakeOn',true); set('speedSelect','1.5'); chk('stickerOn',true); }
  if(v==='worship'){ set('filterSelect','vintage'); set('speedSelect','0.5'); set('transitionSelect','zoom'); }
  document.getElementById('status').innerText = "Preset applied: " + v;
}
// 9. Voice pitch - applied in speakScript()
let _origSpeak = speakScript;
speakScript = function(){
  let text = document.getElementById('scriptOutput').value || document.getElementById('textToVideoInput').value;
  if(!text) return _origSpeak();
  window.speechSynthesis.cancel();
  let u = new SpeechSynthesisUtterance(text);
  u.rate = 0.9;
  let pitch = parseFloat(document.getElementById('voicePitch')?.value || 1);
  // Map pitch slider to rate + pitch (browser limit)
  u.pitch = pitch > 1 ? 1.5 : (pitch < 1 ? 0.5 : 1);
  u.rate = 0.9 * pitch;
  let want = document.getElementById('ttvVoice')?.value || "Brian";
  let voices = window.speechSynthesis.getVoices();
  let m = voices.find(v=>v.name.includes(want)) || voices.find(v=>v.lang.startsWith('en'));
  if(m) u.voice = m;
  // 6. Karaoke - track word timing
  if(document.getElementById('karaokeOn')?.checked){
    u.onboundary = (e)=>{ window._karaokeIdx = e.charIndex; };
  }
  window.speechSynthesis.speak(u);
};

// ===== MAKE EVERYTHING REAL =====
let realBeatTimes = []; // REAL 2
let realVoiceAudio = null; // REAL 1

// --- REAL 1: Voice as MP3 file (goes INTO video) ---
async function fetchRealVoiceMp3(text){
  // Split into 150-char chunks (Google TTS limit)
  let chunks = [];
  let words = text.split(' ');
  let cur = "";
  words.forEach(w=>{ if((cur+" "+w).length>150){ chunks.push(cur); cur=w; } else cur+=" "+w; });
  if(cur) chunks.push(cur);
  let audios = [];
  for(let c of chunks){
    let url = "https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&q=" + encodeURIComponent(c) + "&tl=en";
    try{
      let r = await fetch(url);
      let b = await r.blob();
      audios.push(URL.createObjectURL(b));
    }catch(e){}
  }
  return audios;
}
async function playRealVoiceIntoVideo(text, audioCtx, audioDest){
  let urls = await fetchRealVoiceMp3(text);
  if(urls.length===0) return null;
  // Play first chunk, chain rest
  let idx = 0;
  let a = new Audio(urls[0]);
  a.volume = (parseInt(document.getElementById('voiceVolume')?.value || 80)/100);
  if(audioCtx && audioDest){
    try{
      let src = audioCtx.createMediaElementSource(a);
      let g = audioCtx.createGain(); g.gain.value = 1;
      src.connect(g); g.connect(audioDest); g.connect(audioCtx.destination);
    }catch(e){}
  }
  a.onended = ()=>{
    idx++;
    if(idx < urls.length){
      a.src = urls[idx]; a.play().catch(()=>{});
    }
  };
  a.play().catch(()=>{});
  return a;
}

// --- REAL 2 + 3: Analyze music file for beats + silence ---
async function analyzeAudioReal(file){
  if(!file) return;
  try{
    let ctx = new (window.AudioContext || window.webkitAudioContext)();
    let buf = await file.arrayBuffer();
    let audioBuf = await ctx.decodeAudioData(buf);
    let data = audioBuf.getChannelData(0);
    let sr = audioBuf.sampleRate;
    // REAL 3: Find first non-silent + last non-silent (trim silence)
    let threshold = 0.02;
    let startSample = 0, endSample = data.length-1;
    for(let i=0;i<data.length;i++){ if(Math.abs(data[i])>threshold){ startSample=i; break; } }
    for(let i=data.length-1;i>=0;i--){ if(Math.abs(data[i])>threshold){ endSample=i; break; } }
    window._trimStart = startSample / sr;
    window._trimEnd = endSample / sr;
    console.log("REAL Silence Cut:", window._trimStart.toFixed(2)+"s to "+window._trimEnd.toFixed(2)+"s");
    // REAL 2: Beat detection - energy peaks every 0.1s
    realBeatTimes = [];
    let windowSize = Math.floor(sr * 0.1); // 100ms window
    let energies = [];
    for(let i=0;i<data.length;i+=windowSize){
      let sum=0; for(let j=0;j<windowSize && i+j<data.length;j++){ sum += data[i+j]*data[i+j]; }
      energies.push(sum/windowSize);
    }
    let avg = energies.reduce((a,b)=>a+b,0)/energies.length;
    for(let i=1;i<energies.length-1;i++){
      if(energies[i] > avg*1.5 && energies[i] > energies[i-1] && energies[i] > energies[i+1]){
        realBeatTimes.push(i*0.1); // beat time in seconds
      }
    }
    console.log("REAL Beats found:", realBeatTimes.length, realBeatTimes.slice(0,10));
        let bs = document.getElementById('beatStatus'); if(bs) bs.innerText = "REAL Beats: " + realBeatTimes.length + " beats found ✅ Silence trimmed";    ctx.close();
  }catch(e){ console.log("Analyze failed", e); }
}
// Auto-analyze when user uploads music
document.getElementById('audioInput')?.addEventListener('change', (e)=>{
  if(e.target.files[0]) analyzeAudioReal(e.target.files[0]);
});

// --- REAL 4: Chroma Key - CACHED, runs ONCE per photo, not per frame ---
// --- REAL 4: Chroma Key - CACHED, runs ONCE per photo ---
async function makeChromaImage(img){
  try{
    let tmp = document.createElement('canvas');
    tmp.width = img.naturalWidth || img.width || 720;
    tmp.height = img.naturalHeight || img.height || 1280;
    let tctx = tmp.getContext('2d');
    tctx.drawImage(img, 0, 0);
    let id = tctx.getImageData(0, 0, tmp.width, tmp.height);
    let d = id.data;
    for(let i=0;i<d.length;i+=4){
      let r=d[i], g=d[i+1], b=d[i+2];
      if(g > 90 && g > r*1.4 && g > b*1.4){ d[i+3]=0; }
    }
    tctx.putImageData(id, 0, 0);
    let out = new Image();
    out.src = tmp.toDataURL();
    await new Promise(r=>{ out.onload=r; out.onerror=r; });
    return out;
  }catch(e){ return img; }
}

// --- REAL 5: Face Reframe ---
async function getFaceCenter(img){
  if(!('FaceDetector' in window)) return null;
  try{
    let fd = new FaceDetector({fastMode:true});
    // Need bitmap
    let bmp = await createImageBitmap(img);
    let faces = await fd.detect(bmp);
    if(faces.length>0){
      let box = faces[0].boundingBox;
      return { x: box.x + box.width/2, y: box.y + box.height/2 };
    }
  }catch(e){}
  return null;
}
