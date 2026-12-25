// A single processor reads the same mono buffers for short-lived voices.
// The existing volume ramps, bus routing, panning and compressor stay native.
// Each output is reserved until the audio thread confirms completion.
const slots = 32 // Additional concurrent sources use the unchanged native path.

// Chrome-compatible positive-rate single-shot sampler. Calibration references:
// https://github.com/chromium/chromium/tree/main/third_party/blink/renderer/modules/webaudio
// https://github.com/chromium/chromium/blob/main/third_party/blink/renderer/platform/audio/audio_utilities.cc
export const sourceProgram = `
const frame = time => Math.ceil(Math.round(time * sampleRate * 1024) / 1024)
class Samples extends AudioWorkletProcessor {
  constructor({processorOptions:bank,numberOfOutputs:n}) {
    super()
    this.tracks = new Array(n).fill(null)
    this.port.onmessage = ({data:[i,id,key,time,rate]}) => {
      if (key===null) {
        const s = this.tracks[i]
        if (s && s.id===id) s.end=frame(time)
      } else {
        const [pcm,hz] = bank[key], step = hz/sampleRate * Math.fround(rate)
        // Keep the fractional start offset for pitched samples.
        const begin = frame(time)
        this.tracks[i] = { id, pcm, step, begin, end:Infinity,
          at:Math.max(0,begin-time*sampleRate)*step }
      }
    }
  }
  process(_, outputs) {
    for (let i=0;i<this.tracks.length;i++) {
      const s=this.tracks[i]
      if (!s) continue
      const out=outputs[i][0], pcm=s.pcm
      let at=s.at
      const until=Math.min(out.length,s.end-currentFrame)
      for (let j=Math.max(0,s.begin-currentFrame);j<until && at<pcm.length;j++) {
        const index=Math.floor(at), f=at-index, a=pcm[index]
        out[j]=index+1<pcm.length ? a*(1-f)+pcm[index+1]*f :
          a+(a-pcm[index-1])*f
        at+=s.step
      }
      if (at>=pcm.length || s.end<=currentFrame+out.length) {
        this.tracks[i]=null
        this.port.postMessage([i,s.id])
      } else s.at=at
    }
    return true
  }
}
registerProcessor('rf-sources',Samples)
`

export async function prepareSources(band) {
  const ctx = band.ctx
  if (!ctx?.audioWorklet || !globalThis.AudioWorkletNode) return false
  try {
    // A data URL also works from the standalone file with an opaque origin.
    const url = 'data:text/javascript;charset=utf-8,' + encodeURIComponent(sourceProgram)
    await ctx.audioWorklet.addModule(url)
    if (band.ctx !== ctx || ctx.state === 'closed') return false
    const bank = Object.create(null)
    for (const [name, b] of Object.entries(band.bank)) {
      if (b.numberOfChannels !== 1 || b.length < 2) return false
      bank[name] = [b.getChannelData(0), b.sampleRate]
    }
    const node = new AudioWorkletNode(ctx, 'rf-sources', {
      numberOfInputs: 0,
      numberOfOutputs: slots,
      outputChannelCount: Array(slots).fill(1),
      processorOptions: bank,
    })
    const active = Array(slots).fill(null)
    let serial = 0
    node.port.onmessage = ({ data: [i, id] }) => {
      const src = active[i]
      if (src?.id === id) src.onended?.()
    }
    node.onprocessorerror = () => {
      band.sourceFor = null
      for (const src of active) src?.onended?.()
      node.port.close()
    }
    band.sourceFor = (key) => {
      const i = active.indexOf(null)
      if (i < 0 || !bank[key]) return ctx.createBufferSource()
      const id = ++serial
      // An old completion can never free a reused output.
      const src = (active[i] = {
        id,
        playbackRate: { value: 1 },
        connect(gain) {
          node.connect(gain, i)
        },
        disconnect() {
          if (active[i] !== this) return
          node.disconnect(i)
          active[i] = null
        },
        start(time) {
          node.port.postMessage([
            i,
            id,
            key,
            Math.max(time, ctx.currentTime),
            this.playbackRate.value,
          ])
        },
        stop(time) {
          node.port.postMessage([i, id, null, time])
        },
      })
      return src
    }
    return true
  } catch {
    return false
  }
}
