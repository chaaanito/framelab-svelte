export const gestureNames = { Open_Palm: 'open palm', Victory: 'peace sign', Thumb_Up: 'thumbs up' };
const icons = { Open_Palm: '✋', Victory: '✌️', Thumb_Up: '👍' };

// Keep display logic separate from the camera and AI lifecycle.
export function createGestureFeedback($) {
    let duration = 1;
    const text = (id, value) => { const el = $(id); if (el.textContent !== value) el.textContent = value; };
    function update(progress, detected) {
        const p = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
        const complete = p >= 1;
        const percent = complete ? 100 : Math.floor(p * 100);
        const remaining = complete ? 0 : Math.ceil(duration * (1 - p) * 10) / 10;
        $('gestureFeedback').dataset.detected = String(detected || complete);
        $('gestureProgress').value = percent;
        text('gesturePercent', percent + '%');
        text('gestureTime', complete ? '✓' : remaining.toFixed(1) + 's');
        text('gestureState', complete ? 'Gesture confirmed' : detected ? 'Hold steady…' : 'Waiting for gesture');
        text('gestureHint', complete ? 'Starting the photo countdown.' : 'Keep your hand visible until the bar fills.');
    }
    return {
        show(gesture, seconds) {
            duration = Number.isFinite(seconds) && seconds > 0 ? seconds : 1;
            text('gestureIcon', icons[gesture] || '✋');
            update(0, false);
            $('captureCenter').classList.add('gestureActive');
            $('gestureFeedback').hidden = false;
        },
        update,
        hide() {
            $('gestureFeedback').hidden = true;
            $('captureCenter').classList.remove('gestureActive');
            update(0, false);
        }
    };
}

// Progress is driven exclusively by fresh recognition results, never a cosmetic timer.
export async function waitForGesture({hold, isManual, assertActive, readFrame, recognize, onUpdate, now, delay}) {
    let lastVideo = null, lastFresh = null, detected = false;
    while (true) {
        assertActive();
        if (isManual()) return 'manual';
        const frame = readFrame(), time = now();
        if (frame && frame.currentTime !== lastVideo) {
            lastVideo = frame.currentTime;
            lastFresh = time;
            const progress = hold.update(recognize(frame, time), time);
            detected = hold.start !== null;
            onUpdate(progress, detected);
            if (progress >= 1) return 'gesture';
        } else if (detected && lastFresh !== null && time - lastFresh > 600) {
            // A frozen or stalled camera must not leave a partially filled meter on screen.
            hold.update([], time);
            detected = false;
            onUpdate(0, false);
        }
        await delay(120);
    }
}
