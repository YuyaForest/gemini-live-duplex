const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=name=>fs.readFileSync(require('node:path').join(__dirname,'../../static/'+name),'utf8')
let mood, answer, pending, capture, Mic, sends=0
const env={window:{kanonAvatar:{setExpression(v){mood=v}}},console,AbortController,
 setTimeout,clearTimeout,sampleRate:48000,AudioWorkletProcessor:class{},registerProcessor:(_,c)=>Mic=c,
 fetch:async(_,req)=>{sends++;capture=req.body;return {ok:true,json:async()=>pending||{choice:answer}}}}
vm.createContext(env)
vm.runInContext(read('kanon-mic.js')+'\n'+read('kanon-expression.js')+'\nthis.input=new KanonExpression()',env)
const input=env.input, mic=new Mic()
mic.port={postMessage:data=>input.receive(data.slice())}
const feed=(frames,level)=>{for(let i=0;i<frames;i++)mic.process([[new Float32Array(960).fill(level)]])}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
;(async()=>{
 input.ticket='test'
 feed(40,0);assert.equal(sends,0)
 for(answer of ['normal','smile','surprise','sad','angry','wink']){
  feed(18,.08);feed(18,0);await wait(1);assert.equal(mood,answer)
  assert.ok(capture.length>11000 && capture.length<=192000)
 }
 await wait(900);assert.equal(mood,'normal')
 answer='smile';feed(30,.1);feed(18,0);await wait(1)
 input.remoteSpeaking(true);input.remoteSpeaking(false);await wait(1150);assert.equal(mood,'normal')
 let finish
 pending=new Promise(resolve=>finish=resolve)
 feed(25,.1);feed(18,0);await wait(1);input.stop();finish({choice:'angry'});await wait(1);assert.equal(mood,'normal')
 feed(30,.1);feed(30,0);assert.equal(sends,8)
 console.log('PASS 6 choices, silence, wink, idle, stale response, stop')
})()
