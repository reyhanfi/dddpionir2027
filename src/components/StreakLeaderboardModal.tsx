import { useEffect, useState } from 'react';
import { Flame, Trophy, X } from 'lucide-react';
import { useDailyStore } from '../store/useDailyStore';
import { useModalMotion } from './useModalMotion';
import { RankingsSkeleton } from './Skeleton';
import { dayKey, streakRanking, weekStart } from '../utils/daily';

interface StreakLeaderboardModalProps {
  open: boolean;
  onClose: () => void;
}

export function StreakLeaderboardModal({ open, onClose }: StreakLeaderboardModalProps) {
  const daily = useDailyStore();
  const [today, setToday] = useState(dayKey);
  const motion = useModalMotion(onClose, { open: open && !daily.loading });

  useEffect(() => {
    if (!open) return;
    setToday(dayKey());
    const timer = window.setInterval(() => setToday(dayKey()), 15000);
    const onVisible = () => { if (document.visibilityState === 'visible') setToday(dayKey()); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [open]);

  const start = weekStart(today);
  const streaks = streakRanking(daily.players, daily.completions, start, today);

  return <dialog {...motion.dialogProps} aria-labelledby="leaderboard-title" className="daily-dialog animated-modal streak-board-dialog">
    <div className="game-title-row">
      <h2 id="leaderboard-title"><Flame size={20} /> Leaderboard Streak</h2>
      <button type="button" className="icon-btn" aria-label="Tutup leaderboard" onClick={motion.close}><X size={18} /></button>
    </div>
    <div className="weekly-board streak-leaderboard">
      {daily.loading ? (
        <RankingsSkeleton />
      ) : daily.error ? (
        <div className="board-empty board-empty-compact">Peringkat belum tersedia.</div>
      ) : streaks.length === 0 ? (
        <div className="board-empty board-empty-compact">
          <Trophy size={22} />
          <strong>Belum ada streak minggu ini</strong>
        </div>
      ) : (
        streaks.map((row) => {
          const rank = streaks.findIndex(item => item.score === row.score) + 1;
          return (
            <div className="rank-row" key={row.id}>
              <span className="rank-position" data-first={rank === 1 || undefined}>
                {rank === 1 ? <Trophy size={16} /> : String(rank).padStart(2, '0')}
              </span>
              <span className="rank-avatar">{row.name.slice(0, 2).toUpperCase()}</span>
              <span className="rank-name">
                {row.name}
                {row.id === daily.player.id && <small>Kamu</small>}
              </span>
              <strong className="rank-score">{row.score}<span>hari</span></strong>
            </div>
          );
        })
      )}
    </div>
  </dialog>;
}
