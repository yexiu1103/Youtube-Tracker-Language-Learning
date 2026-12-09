import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CalendarX2, Loader2, PlayCircle } from 'lucide-react';
import { describeError } from '../../lib/supabase';
import {
  CANCEL_REVIEW_PATCH,
  findAvailableReviewDate,
  formatShortDate,
  planStage,
  updateVideoReview,
  type ReviewVideo,
} from '../../lib/videoReview';
import type { ReviewSchedule } from '../../hooks/useReviewSchedule';
import { useToast } from '../Toast';
import ReviewScheduleDialog, { type ShiftNotice } from '../review/ReviewScheduleDialog';

interface StudyVideoReviewsProps {
  videos: ReviewVideo[];
  review: ReviewSchedule;
  today: string;
}

interface MoveNotice {
  title: string;
  targetDate: string;
  finalDate: string;
}

/**
 * Video cần ôn trong Lịch học, đổi lịch theo đúng logic cũ của lịch ôn tập video:
 * 5 nút tròn 0–4 (mốc +1/+4/+14/+30), "Đổi ngày", "Hủy lịch", trần 1 video/ngày (kín thì dời + khung đỏ).
 */
export default function StudyVideoReviews({ videos, review, today }: StudyVideoReviewsProps) {
  const toast = useToast();
  const [dialogId, setDialogId] = useState<string | null>(null);
  const [savingStage, setSavingStage] = useState<number | null>(null);
  const [shift, setShift] = useState<ShiftNotice | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<MoveNotice | null>(null);

  const dialogVideo = dialogId ? review.videos.find((v) => v.id === dialogId) ?? null : null;

  const closeDialog = () => {
    setDialogId(null);
    setShift(null);
  };

  const pickStage = async (stage: number) => {
    if (!dialogVideo) return;
    setShift(null);
    setSavingStage(stage);
    try {
      if (stage === 0) {
        await updateVideoReview(dialogVideo.id, CANCEL_REVIEW_PATCH);
        review.patchLocal(dialogVideo.id, CANCEL_REVIEW_PATCH);
        closeDialog();
        toast.info('Đã hủy lịch ôn tập');
        return;
      }
      const plan = planStage(stage, today, review.countsExcluding(dialogVideo.id));
      await updateVideoReview(dialogVideo.id, plan.patch);
      review.patchLocal(dialogVideo.id, plan.patch);
      if (plan.result.wasShifted) {
        setShift({ targetDate: plan.targetDate, finalDate: plan.result.finalDate, shiftDays: plan.result.shiftDays });
      } else {
        closeDialog();
        toast.success(`Đã đặt lịch ôn mốc ${stage} vào ngày ${formatShortDate(plan.result.finalDate)}`);
      }
    } catch (err) {
      toast.error(`Không lưu được lịch ôn: ${describeError(err)}`);
    } finally {
      setSavingStage(null);
    }
  };

  const changeDate = async (video: ReviewVideo, newDate: string) => {
    if (!newDate) return;
    setNotice(null);
    setBusyId(video.id);
    try {
      const result = findAvailableReviewDate(newDate, review.countsExcluding(video.id));
      await updateVideoReview(video.id, {
        review_enabled: true,
        review_mastered: false,
        review_stage: Math.max(1, video.review_stage),
        next_review_date: result.finalDate,
      });
      review.patchLocal(video.id, { next_review_date: result.finalDate });
      setEditingId(null);
      if (result.wasShifted) setNotice({ title: video.title, targetDate: newDate, finalDate: result.finalDate });
      else toast.success(`Đã chuyển video ôn sang ${formatShortDate(result.finalDate)}`);
    } catch (err) {
      toast.error(`Không đổi được ngày ôn: ${describeError(err)}`);
    } finally {
      setBusyId(null);
    }
  };

  const cancel = async (video: ReviewVideo) => {
    setNotice(null);
    setBusyId(video.id);
    try {
      await updateVideoReview(video.id, CANCEL_REVIEW_PATCH);
      review.patchLocal(video.id, CANCEL_REVIEW_PATCH);
      toast.info('Đã hủy lịch ôn tập');
    } catch (err) {
      toast.error(`Không hủy được lịch ôn: ${describeError(err)}`);
    } finally {
      setBusyId(null);
    }
  };

  if (videos.length === 0 && !notice) return null;

  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Video cần ôn ({videos.length})</h2>

      {notice && (
        <div className="mb-2 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm font-semibold text-rose-700" role="alert">
          Ngày {formatShortDate(notice.targetDate)} đã có video ôn tập. “{notice.title}” được chuyển sang ngày: {formatShortDate(notice.finalDate)}.
        </div>
      )}

      <ul className="space-y-2">
        {videos.map((v) => {
          const busy = busyId === v.id;
          return (
            <li key={v.id} className="rounded-xl bg-white p-2 shadow-sm ring-1 ring-amber-200">
              <Link to={`/watch/${v.id}`} className="flex items-center gap-3 rounded-lg hover:bg-amber-50/50">
                <img
                  src={v.thumbnail_url ?? `https://i.ytimg.com/vi/${v.youtube_video_id}/mqdefault.jpg`}
                  alt=""
                  className="aspect-video w-24 shrink-0 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-medium text-stone-800">{v.title}</p>
                  <p className="text-xs text-amber-700">
                    Mốc {v.review_stage}/4
                    {(v.next_review_date as string) < today && ` · chưa hoàn thành từ ${formatShortDate(v.next_review_date as string)}`}
                  </p>
                </div>
                <PlayCircle className="mr-1 h-6 w-6 shrink-0 text-amber-600" />
              </Link>

              <div className="mt-2 flex flex-wrap items-center gap-2 pl-1">
                <button
                  type="button"
                  onClick={() => setDialogId(v.id)}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-sky-700 ring-1 ring-sky-200 hover:bg-sky-50"
                  aria-label="Đổi mốc ôn tập"
                >
                  <Calendar className="h-3.5 w-3.5" />
                  Mốc ôn
                </button>
                {editingId === v.id ? (
                  <input
                    type="date"
                    min={today}
                    defaultValue={v.next_review_date ?? today}
                    autoFocus
                    disabled={busy}
                    onChange={(e) => void changeDate(v, e.target.value)}
                    onBlur={() => !busy && setEditingId(null)}
                    className="rounded-lg border border-stone-300 px-2 py-1 text-xs"
                  />
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setEditingId(v.id)}
                    className="rounded-lg px-2 py-1.5 text-xs font-medium text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50"
                  >
                    Đổi ngày
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void cancel(v)}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                >
                  <CalendarX2 className="h-3.5 w-3.5" />
                  Hủy lịch
                </button>
                {busy && <Loader2 className="h-4 w-4 animate-spin text-stone-400" />}
              </div>
            </li>
          );
        })}
      </ul>

      <ReviewScheduleDialog
        open={dialogVideo !== null}
        activeStage={dialogVideo?.review_enabled ? dialogVideo.review_stage : 0}
        nextReviewDate={dialogVideo?.review_enabled ? dialogVideo.next_review_date : null}
        mastered={Boolean(dialogVideo?.review_mastered)}
        savingStage={savingStage}
        shift={shift}
        onPick={(s) => void pickStage(s)}
        onClose={closeDialog}
      />
    </section>
  );
}
