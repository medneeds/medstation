import { describe, expect, it } from 'vitest';
import { consultationAudioPath, retainedAudioParts } from '../consultationAudio';

describe('áudio privado do atendimento', () => {
  it('separa os arquivos por médico e caso, sem nomes de pacientes', () => {
    expect(consultationAudioPath('medico-1', 'caso-1', 'sessao', 0, 'audio/mp4')).toBe('medico-1/caso-1/sessao-001.m4a');
    expect(consultationAudioPath('medico-2', 'caso-1', 'sessao', 0, 'audio/mp4')).not.toBe(consultationAudioPath('medico-1', 'caso-1', 'sessao', 0, 'audio/mp4'));
  });
  it('preserva cada parte e a ordem ao retomar gravação, sem concatenar cabeçalhos', () => {
    const first = new Blob(['primeiro'], { type: 'audio/webm' });
    const second = new Blob(['segundo'], { type: 'audio/webm' });
    expect(retainedAudioParts([first], [new Blob([]), second])).toEqual([first, second]);
  });
  it('preserva o arquivo enviado como uma parte completa', () => {
    const imported = new Blob(['audio original'], { type: 'audio/mpeg' });
    expect(retainedAudioParts([], [imported])).toEqual([imported]);
    expect(consultationAudioPath('medico', 'caso', 'sessao', 0, imported.type)).toBe('medico/caso/sessao-001.mp3');
  });
});