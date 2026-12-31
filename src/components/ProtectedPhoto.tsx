import { useEffect, useRef, useState, type ImgHTMLAttributes } from 'react';
import { useAccount } from '../store/AccountContext';
import { hasSignedInProfile } from '../utils/access';
import { loadPrivatePhoto } from '../lib/privatePhotos';

const EMPTY = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/%3E';
type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'onError'> & { src: string; onUnavailable?: () => void };

export function ProtectedPhoto({ src, onUnavailable, loading, ...props }: Props) {
  const account = useAccount();
  const allowed = hasSignedInProfile(account.user, account.profile);
  const [photo, setPhoto] = useState('');
  const [nearby, setNearby] = useState(loading !== 'lazy');
  const image = useRef<HTMLImageElement>(null);
  const fail = useRef(onUnavailable);
  fail.current = onUnavailable;
  useEffect(() => {
    const node = image.current;
    if (nearby || !node) return;
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { setNearby(true); observer.disconnect(); } }, { rootMargin: '160px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [nearby]);
  useEffect(() => {
    setPhoto('');
    if (!allowed || !nearby) return;
    const controller = new AbortController();
    let objectUrl = '';
    void loadPrivatePhoto(src, controller.signal).then(blob => {
      if (controller.signal.aborted) return;
      objectUrl = URL.createObjectURL(blob);
      setPhoto(objectUrl);
    }).catch(() => { if (!controller.signal.aborted) fail.current?.(); });
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [src, allowed, nearby, account.user?.id]);
  return <img {...props} ref={image} src={allowed && photo ? photo : EMPTY} aria-busy={!photo} loading={loading} onError={() => fail.current?.()} />;
}
