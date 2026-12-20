// A release-to-confirm gate: one unambiguous hand command, fresh video frames,
// a neutral interval before arming, and a second neutral interval to execute.
export const previewCommands = Object.freeze({
    Victory: { label: 'Enlarge / restore QR', icon: '✌️', action: 'qr' },
    Thumb_Up: { label: 'Take another', icon: '👍', action: 'again' },
    Open_Palm: { label: 'Finish / main menu', icon: '✋', action: 'home' }
});
export class PreviewGestureGate {
    constructor({holdMs=2000, confidence=.75, neutralMs=700, graceMs=3000}={}) {
        Object.assign(this,{holdMs,confidence,neutralMs,graceMs}); this.reset();
    }
    reset() { this.last=null; this.since=null; this.neutral=null; this.target=null; this.phase='arming'; this.started=null; }
    step(categories, now) {
        if (this.last!==null && (now-this.last>600 || now<this.last)) this.reset();
        this.last=now; if(this.started===null)this.started=now;
        const list=Array.isArray(categories)?categories:[];
        const neutral=list.length===0||list.every(g=>['None','Unknown'].includes(g.categoryName));
        const matches=list.filter(g=>Object.hasOwn(previewCommands,g.categoryName)&&g.score>=this.confidence);
        // Do not choose between competing hands or commands. A low-confidence
        // command is not a neutral release either.
        const candidate=matches.length===1&&list.length===1?matches[0].categoryName:null;
        const state=(phase,progress=0,action=null)=>({phase,progress,target:this.target,action});
        if(this.phase==='arming') {
            if(!neutral)this.neutral=null;
            else if(this.neutral===null)this.neutral=now;
            if(this.neutral!==null&&now-this.neutral>=this.neutralMs&&now-this.started>=this.graceMs){this.phase='ready';this.neutral=null;}
            return state(this.phase);
        }
        if(this.phase==='confirmed') {
            if(neutral){if(this.neutral===null)this.neutral=now;if(now-this.neutral>=this.neutralMs){const action=previewCommands[this.target].action;this.reset();return state('arming',0,action);}}
            else {this.neutral=null;if(candidate!==this.target){this.reset();return state('arming');}}
            return state('confirmed',1);
        }
        if(!candidate){this.target=null;this.since=null;this.phase='ready';return state('ready');}
        if(this.target!==candidate){this.target=candidate;this.since=now;}
        this.phase='holding'; const progress=Math.min(1,(now-this.since)/this.holdMs);
        if(progress>=1){this.phase='confirmed';this.neutral=null;}
        return state(this.phase,progress);
    }
}
