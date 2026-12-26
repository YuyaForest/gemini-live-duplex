"""Local-only audio regression page. No credentials, microphone or Gemini calls."""
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
base=Path(__file__).resolve().parents[2]
probe="""
const test = document.createElement('button')
test.innerText='Run audio test'
test.style='position:fixed;top:0;left:0;z-index:9999'
document.body.append(test)
test.onclick=async()=>{
 const ctx=ensureAudioContext()
 await ctx.resume()
 const dest=ctx.createMediaStreamDestination()
 const osc=ctx.createOscillator(), gain=ctx.createGain()
 gain.gain.value=0
 osc.connect(gain).connect(dest)
 osc.start()
 // Keep test tones off the speakers, but exercise the playback gate.
 const silent=ctx.createMediaStreamDestination()
 remoteAudio.srcObject=silent.stream
 await remoteAudio.play()
 attachRemoteAnalyser(dest.stream)
 const values=[],frames=[]
 const wait=ms=>new Promise(r=>setTimeout(r,ms))
 for(const level of [0,.04,.19,0,.12,-1]){
   if(level<0)stopAudioAnalysisLoop()
   else gain.gain.value=level
   await wait(550)
   values.push(Math.round(opening*100))
   const canvas=document.querySelector('canvas')
   const sample=canvas.getContext('2d').getImageData(320,350,128,110).data
   let red=0
   for(let i=0;i<sample.length;i+=4)if(sample[i]-sample[i+1]>55)red++
   frames.push(red)
 }
 osc.stop();remoteAudio.srcObject=null
 test.innerText='Open % '+values.join(',')+' pixels '+frames.join(',')
}
"""
class Test(BaseHTTPRequestHandler):
 def do_GET(self):
  if self.path=='/':
   text=(base/'templates/index.html').read_text(encoding='utf8')
   data=text.encode()
   mime='text/html; charset=utf-8'
  elif self.path=='/static/app.js':
   text=(base/'static/app.js').read_text(encoding='utf8')
   data=(text[:text.rindex('});')]+probe+'});').encode()
   mime='text/javascript'
  elif self.path in ['/static/kanon-expression.js','/static/style.css','/static/kanon.js','/static/images/char-mouth-closed.png','/static/images/char-mouth-open.png']:
   data=(base/self.path[1:]).read_bytes()
   mime={'js':'text/javascript','css':'text/css','png':'image/png'}[self.path.split('.')[-1]]
  else:
   self.send_error(404);return
  self.send_response(200);self.send_header('Content-Type',mime);self.end_headers();self.wfile.write(data)
if __name__=='__main__':ThreadingHTTPServer(('127.0.0.1',8740),Test).serve_forever()
