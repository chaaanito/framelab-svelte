// Browser-only MediaPipe inference. Model assets are served by this booth.
let runtime;
async function vision(){
  if(!runtime) runtime=import('./vendor/vision_bundle.mjs').then(async m=>({m,files:await m.FilesetResolver.forVisionTasks(new URL('./vendor/wasm/',import.meta.url).href.replace(/\/$/,''))})).catch(e=>{runtime=null;throw e});
  return runtime;
}
export class GestureHold {
  constructor(target,threshold,holdMs){Object.assign(this,{target,threshold,holdMs,start:null,last:null});}
  update(gestures,now){
    const match=gestures.some(g=>g.categoryName===this.target&&g.score>=this.threshold);
    if(!match||this.last!==null&&now-this.last>600)this.start=null;
    this.last=now;
    if(!match)return 0;
    if(this.start===null)this.start=now;
    return Math.min(1,(now-this.start)/this.holdMs);
  }
}
export function maskAlpha(p,threshold,feather){
  if(!Number.isFinite(p))return 0;
  if(feather===0)return p>=threshold?255:0;
  const x=Math.max(0,Math.min(1,(p-threshold+feather/2)/feather));
  return Math.round(255*x*x*(3-2*x));
}
export async function createEngine(config){
  const {m,files}=await vision();
  let segmenter,recognizer;
  try{
    if(config.removeBg)segmenter=await m.ImageSegmenter.createFromOptions(files,{baseOptions:{modelAssetPath:new URL('./models/selfie_segmenter_landscape.tflite',import.meta.url).href,delegate:'CPU'},runningMode:'IMAGE',outputConfidenceMasks:true,outputCategoryMask:false});
    if(config.gesture!=='off')recognizer=await m.GestureRecognizer.createFromOptions(files,{baseOptions:{modelAssetPath:new URL('./models/gesture_recognizer.task',import.meta.url).href,delegate:'CPU'},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.5,minHandPresenceConfidence:.5,minTrackingConfidence:.5});
    const mask=document.createElement('canvas');
    const cut=(input)=>{
      if(!segmenter)return input;
      let out;
      segmenter.segment(input,result=>{
        const masks=result.confidenceMasks;
        if(!masks?.length)throw Error('No segmentation mask returned');
        const labels=segmenter.getLabels();
        const idx=labels.findIndex(x=>/person|foreground|human/i.test(x));
        const mp=masks[idx>=0&&idx<masks.length?idx:masks.length-1];
        const p=mp.getAsFloat32Array();
        mask.width=mp.width;mask.height=mp.height;
        const mc=mask.getContext('2d'), pixels=mc.createImageData(mp.width,mp.height);
        for(let i=0;i<p.length;i++)pixels.data[i*4+3]=maskAlpha(p[i],config.maskThreshold/100,config.maskFeather/100);
        mc.putImageData(pixels,0,0);
        out=document.createElement('canvas');out.width=input.width;out.height=input.height;
        const ctx=out.getContext('2d');ctx.drawImage(input,0,0);ctx.globalCompositeOperation='destination-in';ctx.imageSmoothingEnabled=true;ctx.drawImage(mask,0,0,out.width,out.height);ctx.globalCompositeOperation='source-over';
      });
      if(!out)throw Error('Segmentation produced no image');return out;
    };
    return {cut,recognize(video,now){return recognizer?recognizer.recognizeForVideo(video,now).gestures.flat():[]},recognizeHands(video,now){return recognizer?recognizer.recognizeForVideo(video,now).gestures.map(hand=>hand.reduce((best,g)=>!best||g.score>best.score?g:best,null)).filter(Boolean):[]},close(){segmenter?.close();recognizer?.close();}};
  }catch(e){segmenter?.close();recognizer?.close();throw e;}
}
