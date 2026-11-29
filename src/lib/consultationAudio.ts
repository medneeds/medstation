export const CONSULTATION_AUDIO_BUCKET = 'consultation-audio';

export function consultationAudioPath(userId: string, caseId: string, sessionId: string, index: number, mime: string): string {
  const extension = mime.includes('mp4') || mime.includes('m4a') ? 'm4a'
    : mime.includes('mpeg') ? 'mp3' : mime.includes('wav') ? 'wav'
    : mime.includes('ogg') || mime.includes('opus') ? 'ogg'
    : mime.includes('aac') ? 'aac' : mime.includes('flac') ? 'flac' : 'webm';
  return `${userId}/${caseId}/${sessionId}-${String(index + 1).padStart(3, '0')}.${extension}`;
}

/** Keep independently recorded containers separate; concatenation loses later parts. */
export function retainedAudioParts(previous: Blob[], recorded: Blob[]): Blob[] {
  return [...previous, ...recorded.filter((blob) => blob.size > 0)];
}