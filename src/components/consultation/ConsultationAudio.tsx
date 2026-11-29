import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Download, Headphones, Loader2, LockKeyhole } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { CONSULTATION_AUDIO_BUCKET, consultationAudioPath } from '@/lib/consultationAudio';
import { toast } from 'sonner';

export function ConsultationAudio({ paths = [], blobs = [] }: { paths?: string[]; blobs?: Blob[] }) {
  const [urls, setUrls] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [opened, setOpened] = useState(false);
  const count = paths.length || blobs.length;

  useEffect(() => {
    if (!opened || paths.length) return;
    const localUrls = blobs.map((blob) => URL.createObjectURL(blob));
    setUrls(localUrls);
    return () => localUrls.forEach((url) => URL.revokeObjectURL(url));
  }, [opened, blobs, paths.length]);

  const listen = async () => {
    if (!paths.length) { setOpened(true); return; }
    setLoading(true);
    try {
      const { data, error } = await supabase.storage.from(CONSULTATION_AUDIO_BUCKET).createSignedUrls(paths, 3600);
      if (error || !data || data.some((item) => !item.signedUrl)) throw error || new Error('Áudio indisponível');
      setUrls(data.map((item) => item.signedUrl));
      setOpened(true);
    } catch {
      toast.error('Não foi possível abrir o áudio. Tente novamente.');
    } finally { setLoading(false); }
  };

  const download = async (index: number) => {
    try {
      let blob = blobs[index];
      if (paths.length) {
        const { data, error } = await supabase.storage.from(CONSULTATION_AUDIO_BUCKET).download(paths[index]);
        if (error || !data) throw error || new Error('Áudio indisponível');
        blob = data;
      }
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = paths[index]?.split('/').pop() || (blob instanceof File ? blob.name : consultationAudioPath('local', 'consulta', 'audio', index, blob.type).split('/').pop() || 'consulta.webm');
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { toast.error('Não foi possível baixar o áudio. Tente novamente.'); }
  };

  if (!count) return null;
  return (
    <section className="min-w-0 space-y-2 border-t border-border pt-3" aria-label="Áudio do atendimento">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium"><LockKeyhole className="h-4 w-4 text-primary" />Áudio do atendimento{count > 1 ? ` · ${count} partes` : ''}</span>
        <Button size="sm" variant="outline" onClick={listen} disabled={loading} className="gap-2">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Headphones className="h-4 w-4" />}Ouvir áudio
        </Button>
      </div>
      {opened && urls.map((url, index) => (
        <div key={url} className="flex flex-wrap items-center gap-2">
          {count > 1 && <span className="text-xs text-muted-foreground">Parte {index + 1}</span>}
          <audio controls preload="metadata" src={url} className="h-10 min-w-0 w-full sm:w-64" aria-label={`Reproduzir áudio parte ${index + 1}`} onError={() => toast.error('Não foi possível reproduzir. Toque em Ouvir áudio para renovar o acesso ou baixe o arquivo.')} />
          <Button size="icon" variant="ghost" title={`Baixar áudio parte ${index + 1}`} aria-label={`Baixar áudio parte ${index + 1}`} onClick={() => void download(index)}><Download className="h-4 w-4" /></Button>
        </div>
      ))}
    </section>
  );
}