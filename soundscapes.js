/**
 * Web Audio API Soundscapes Synthesizer for Weather App
 * Generates procedural audio for Rain, Thunder, Wind, and Nature without external audio dependencies.
 */

class WeatherSoundscapes {
  constructor() {
    this.audioCtx = null;
    this.isInitialized = false;
    
    // Active nodes reference
    this.rainNode = null;
    this.rainGain = null;
    this.windNode = null;
    this.windGain = null;
    this.windFilter = null;
    this.windLfo = null;
    
    // Active states
    this.states = {
      rain: false,
      thunder: false,
      wind: false,
      birds: false
    };
    
    this.volumes = {
      rain: 0.5,
      thunder: 0.6,
      wind: 0.4,
      birds: 0.3
    };
    
    this.birdsInterval = null;
  }

  init() {
    if (this.isInitialized) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext) {
      this.audioCtx = new AudioContext();
      this.isInitialized = true;
    }
  }

  async ensureAudioContext() {
    this.init();
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume();
    }
  }

  // Create White/Pink Noise Buffer
  createNoiseBuffer(type = 'pink', durationSeconds = 3) {
    if (!this.audioCtx) return null;
    const bufferSize = this.audioCtx.sampleRate * durationSeconds;
    const buffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      if (type === 'pink') {
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
        data[i] *= 0.11; // scale volume down
        b6 = white * 0.115926;
      } else {
        data[i] = white;
      }
    }
    return buffer;
  }

  // Toggle Rain Soundscape
  async toggleRain(enable = true) {
    await this.ensureAudioContext();
    if (!this.audioCtx) return;

    if (enable && !this.states.rain) {
      const buffer = this.createNoiseBuffer('pink', 4);
      const noiseSource = this.audioCtx.createBufferSource();
      noiseSource.buffer = buffer;
      noiseSource.loop = true;

      // Low pass filter for soft rain ambient
      const filter = this.audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1200;

      this.rainGain = this.audioCtx.createGain();
      this.rainGain.gain.setValueAtTime(this.volumes.rain, this.audioCtx.currentTime);

      noiseSource.connect(filter);
      filter.connect(this.rainGain);
      this.rainGain.connect(this.audioCtx.destination);

      noiseSource.start();
      this.rainNode = noiseSource;
      this.states.rain = true;
    } else if (!enable && this.states.rain) {
      if (this.rainGain) {
        this.rainGain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.5);
        setTimeout(() => {
          if (this.rainNode) this.rainNode.stop();
          this.rainNode = null;
          this.states.rain = false;
        }, 500);
      }
    }
  }

  // Trigger Single Thunder Crack
  async triggerThunder() {
    await this.ensureAudioContext();
    if (!this.audioCtx) return;

    const buffer = this.createNoiseBuffer('pink', 2.5);
    const noiseSource = this.audioCtx.createBufferSource();
    noiseSource.buffer = buffer;

    const filter = this.audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(400, this.audioCtx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(80, this.audioCtx.currentTime + 2.0);

    const thunderGain = this.audioCtx.createGain();
    const now = this.audioCtx.currentTime;
    
    // Attack and decay envelope for thunder rumble
    thunderGain.gain.setValueAtTime(0.01, now);
    thunderGain.gain.linearRampToValueAtTime(this.volumes.thunder, now + 0.1);
    thunderGain.gain.exponentialRampToValueAtTime(0.001, now + 2.5);

    noiseSource.connect(filter);
    filter.connect(thunderGain);
    thunderGain.connect(this.audioCtx.destination);

    noiseSource.start(now);
    noiseSource.stop(now + 2.5);
  }

  // Toggle Wind Gust Soundscape
  async toggleWind(enable = true) {
    await this.ensureAudioContext();
    if (!this.audioCtx) return;

    if (enable && !this.states.wind) {
      const buffer = this.createNoiseBuffer('pink', 4);
      const noiseSource = this.audioCtx.createBufferSource();
      noiseSource.buffer = buffer;
      noiseSource.loop = true;

      // Bandpass filter for whistling wind effect
      this.windFilter = this.audioCtx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 400;
      this.windFilter.Q.value = 3.0;

      // LFO to modulate wind frequency (gusts)
      this.windLfo = this.audioCtx.createOscillator();
      this.windLfo.frequency.value = 0.2; // 0.2 Hz slow sway
      const lfoGain = this.audioCtx.createGain();
      lfoGain.gain.value = 300; // modulate freq between 100Hz and 700Hz

      this.windLfo.connect(lfoGain);
      lfoGain.connect(this.windFilter.frequency);

      this.windGain = this.audioCtx.createGain();
      this.windGain.gain.setValueAtTime(this.volumes.wind, this.audioCtx.currentTime);

      noiseSource.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.audioCtx.destination);

      noiseSource.start();
      this.windLfo.start();
      this.windNode = noiseSource;
      this.states.wind = true;
    } else if (!enable && this.states.wind) {
      if (this.windGain) {
        this.windGain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.5);
        setTimeout(() => {
          if (this.windNode) this.windNode.stop();
          if (this.windLfo) this.windLfo.stop();
          this.windNode = null;
          this.windLfo = null;
          this.states.wind = false;
        }, 500);
      }
    }
  }

  // Trigger Procedural Bird Chirp
  async triggerBirdChirp() {
    await this.ensureAudioContext();
    if (!this.audioCtx) return;

    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    const now = this.audioCtx.currentTime;

    const startFreq = 2000 + Math.random() * 1500;
    const endFreq = startFreq + (Math.random() > 0.5 ? 800 : -600);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.15);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(this.volumes.birds * 0.3, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    gain.connect(this.audioCtx.destination);

    osc.start(now);
    osc.stop(now + 0.2);
  }

  // Toggle Nature / Birds Soundscape
  async toggleBirds(enable = true) {
    await this.ensureAudioContext();
    if (!this.audioCtx) return;

    if (enable && !this.states.birds) {
      this.states.birds = true;
      this.birdsInterval = setInterval(() => {
        if (Math.random() > 0.3) {
          this.triggerBirdChirp();
          if (Math.random() > 0.5) {
            setTimeout(() => this.triggerBirdChirp(), 180);
          }
        }
      }, 2000);
    } else if (!enable && this.states.birds) {
      if (this.birdsInterval) clearInterval(this.birdsInterval);
      this.birdsInterval = null;
      this.states.birds = false;
    }
  }

  // Master Volume Set
  setVolume(type, val) {
    this.volumes[type] = parseFloat(val);
    if (type === 'rain' && this.rainGain) {
      this.rainGain.gain.setValueAtTime(this.volumes.rain, this.audioCtx.currentTime);
    } else if (type === 'wind' && this.windGain) {
      this.windGain.gain.setValueAtTime(this.volumes.wind, this.audioCtx.currentTime);
    }
  }

  stopAll() {
    this.toggleRain(false);
    this.toggleWind(false);
    this.toggleBirds(false);
  }
}

window.weatherSoundscapes = new WeatherSoundscapes();
