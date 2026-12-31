import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  Flag,
  LogOut,
  MessageCircle,
  Send,
  ShieldCheck,
  Shuffle,
  SmilePlus,
  Trash2,
} from 'lucide-react';
import {
  auth,
  db,
  getFriendlyWallError,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  checkWallSafety,
  extractSingleEmoji,
  generateRandomAlias,
  getOrCreateSessionAlias,
  sanitizeWallId,
  saveSessionAlias,
  WALL_REPORT_REASONS,
  WALL_SEEKING,
  WALL_TOPICS,
  type WallReportReason,
  type WallSeeking,
  type WallTopic,
} from '../utils/wallSafety';
import { CrisisBanner } from './CrisisBanner';

interface WallPostDoc {
  id: string;
  authorId: string;
  alias: string;
  topic: WallTopic;
  seeking: WallSeeking;
  text: string;
  status: 'visible' | 'hidden';
  replyCount: number;
  reportCount: number;
  createdAt?: Timestamp | null;
}

interface WallEmojiSummary {
  counts: { emoji: string; count: number }[];
  mine: string | null;
}

interface WallReplyDoc {
  id: string;
  authorId: string;
  alias: string;
  text: string;
  beenThereCount: number;
  createdAt?: Timestamp | null;
}

function formatWallTime(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  const date = ts.toDate();
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

interface SupportWallProps {
  onOpenHelp: () => void;
}

export const SupportWall: React.FC<SupportWallProps> = ({ onOpenHelp }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [alias, setAlias] = useState<string>(() => getOrCreateSessionAlias());
  const [posts, setPosts] = useState<WallPostDoc[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [feedError, setFeedError] = useState('');

  // Filters
  const [topicFilter, setTopicFilter] = useState<'All' | WallTopic>('All');

  // Composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [postTopic, setPostTopic] = useState<WallTopic>('Just venting');
  const [postSeeking, setPostSeeking] = useState<WallSeeking>('Just read it');
  const [postText, setPostText] = useState('');
  const [postError, setPostError] = useState('');
  const [postCrisis, setPostCrisis] = useState(false);
  const [posting, setPosting] = useState(false);
  const [notice, setNotice] = useState('');

  // Custom phone-keyboard emoji reactions per post
  const [emojiByPost, setEmojiByPost] = useState<Record<string, WallEmojiSummary>>({});
  const [emojiPickerPostId, setEmojiPickerPostId] = useState<string | null>(null);
  const [emojiInput, setEmojiInput] = useState('');
  const [emojiError, setEmojiError] = useState('');
  const [reactingId, setReactingId] = useState<string | null>(null);

  // Replies state (loaded on demand when expanded)
  const [openRepliesId, setOpenRepliesId] = useState<string | null>(null);
  const [repliesByPost, setRepliesByPost] = useState<Record<string, WallReplyDoc[]>>({});
  const [loadingRepliesId, setLoadingRepliesId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [replyError, setReplyError] = useState('');
  const [replyCrisis, setReplyCrisis] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [myReplyBeenThere, setMyReplyBeenThere] = useState<Record<string, boolean>>({});

  // Reporting & delete confirm state
  const [reportingPostId, setReportingPostId] = useState<string | null>(null);
  const [reportedIds, setReportedIds] = useState<Record<string, boolean>>({});
  const [confirmDeletePostId, setConfirmDeletePostId] = useState<string | null>(null);

  // Track Firebase Auth readiness
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Single bounded live listener on visible Wall posts only when authenticated
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) {
      setPosts([]);
      return;
    }
    setLoadingFeed(true);
    setFeedError('');
    const path = 'wallPosts';
    const q = query(collection(db, path), where('status', '==', 'visible'), limit(40));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const docs: WallPostDoc[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              authorId: String(data.authorId ?? ''),
              alias: String(data.alias ?? 'Quiet Fern'),
              topic: data.topic as WallTopic,
              seeking: data.seeking as WallSeeking,
              text: String(data.text ?? ''),
              status: (data.status === 'hidden' ? 'hidden' : 'visible') as 'visible' | 'hidden',
              replyCount: Number(data.replyCount ?? 0),
              reportCount: Number(data.reportCount ?? 0),
              createdAt: data.createdAt ?? null,
            };
          })
          .sort((a, b) => {
            const am = a.createdAt?.toMillis?.() ?? Date.now();
            const bm = b.createdAt?.toMillis?.() ?? Date.now();
            return bm - am;
          });
        setPosts(docs);
        setLoadingFeed(false);
        // Load custom emoji reactions for visible posts (bounded per post)
        void Promise.all(
          docs.slice(0, 30).map(async (p) => {
            try {
              const snap = await getDocs(
                query(collection(db, 'wallPosts', p.id, 'reactions'), limit(100)),
              );
              const countMap = new Map<string, number>();
              let mine: string | null = null;
              snap.docs.forEach((rd) => {
                const rdata = rd.data();
                const em = typeof rdata.emoji === 'string' ? rdata.emoji : null;
                if (!em) return;
                countMap.set(em, (countMap.get(em) ?? 0) + 1);
                if (rd.id === uid) mine = em;
              });
              const counts = Array.from(countMap.entries())
                .map(([emoji, count]) => ({ emoji, count }))
                .sort((a, b) => b.count - a.count);
              return [p.id, { counts, mine } as WallEmojiSummary] as const;
            } catch {
              return [p.id, { counts: [], mine: null } as WallEmojiSummary] as const;
            }
          }),
        ).then((entries) => {
          setEmojiByPost((prev) => {
            const next = { ...prev };
            for (const [postId, summary] of entries) {
              next[postId] = summary;
            }
            return next;
          });
        });
      },
      (err) => {
        setLoadingFeed(false);
        setFeedError(getFriendlyWallError(err));
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch {
          // already logged cleanly
        }
      }
    );
    return unsubscribe;
  }, [authReady, uid]);

  const visiblePosts = useMemo(() => {
    if (topicFilter === 'All') return posts;
    return posts.filter((p) => p.topic === topicFilter);
  }, [posts, topicFilter]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setFeedError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!/popup-closed-by-user/i.test(msg)) {
        setFeedError('Could not complete sign-in right now. Please allow pop-ups and try again.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleShuffleAlias = () => {
    let next = generateRandomAlias();
    if (next === alias) next = generateRandomAlias();
    setAlias(next);
    saveSessionAlias(next);
  };

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 4000);
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid) return;
    setPostError('');
    setPostCrisis(false);

    const check = checkWallSafety(postText, 8, 800);
    if (!check.ok) {
      if (check.kind === 'crisis') {
        setPostCrisis(true);
      } else {
        setPostError(check.message ?? 'Please check your message before posting.');
      }
      return;
    }

    setPosting(true);
    const postId = sanitizeWallId('wp');
    const path = `wallPosts/${postId}`;
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'wallPosts', postId), {
        authorId: uid,
        alias,
        topic: postTopic,
        seeking: postSeeking,
        text: postText.trim(),
        status: 'visible',
        reactionCounts: {
          been_there: 0,
          warmth: 0,
          listening: 0,
          not_alone: 0,
        },
        replyCount: 0,
        reportCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setPostText('');
      setComposerOpen(false);
      flashNotice(`Shared gently as ${alias}. You can take it back anytime.`);
    } catch (err) {
      setPostError(getFriendlyWallError(err));
      try {
        handleFirestoreError(err, OperationType.CREATE, path);
      } catch {
        // logged
      }
    } finally {
      setPosting(false);
    }
  };

  const loadPostReactions = async (postId: string) => {
    if (!uid) return;
    try {
      const snap = await getDocs(
        query(collection(db, 'wallPosts', postId, 'reactions'), limit(100)),
      );
      const countMap = new Map<string, number>();
      let mine: string | null = null;
      snap.docs.forEach((rd) => {
        const rdata = rd.data();
        const em = typeof rdata.emoji === 'string' ? rdata.emoji : null;
        if (!em) return;
        countMap.set(em, (countMap.get(em) ?? 0) + 1);
        if (rd.id === uid) mine = em;
      });
      const counts = Array.from(countMap.entries())
        .map(([emoji, count]) => ({ emoji, count }))
        .sort((a, b) => b.count - a.count);
      setEmojiByPost((prev) => ({ ...prev, [postId]: { counts, mine } }));
    } catch {
      // ignore reaction refresh error
    }
  };

  const handleSetEmojiReaction = async (postId: string, emoji: string) => {
    if (!uid || reactingId) return;
    setReactingId(postId);
    setFeedError('');
    setEmojiError('');
    const rxnRef = doc(db, 'wallPosts', postId, 'reactions', uid);
    try {
      const currentMine = emojiByPost[postId]?.mine ?? null;
      const batch = writeBatch(db);
      if (currentMine === emoji) {
        batch.delete(rxnRef);
        await batch.commit();
      } else if (currentMine) {
        batch.update(rxnRef, { emoji });
        await batch.commit();
      } else {
        batch.set(rxnRef, { userId: uid, emoji, createdAt: serverTimestamp() });
        await batch.commit();
      }
      setEmojiPickerPostId(null);
      setEmojiInput('');
      await loadPostReactions(postId);
    } catch (err) {
      setFeedError(getFriendlyWallError(err));
      try {
        handleFirestoreError(err, OperationType.WRITE, `wallPosts/${postId}/reactions/${uid}`);
      } catch {
        // logged
      }
    } finally {
      setReactingId(null);
    }
  };

  const loadReplies = async (postId: string) => {
    setLoadingRepliesId(postId);
    const path = `wallPosts/${postId}/replies`;
    try {
      const snap = await getDocs(query(collection(db, path), limit(30)));
      const list: WallReplyDoc[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            authorId: String(data.authorId ?? ''),
            alias: String(data.alias ?? 'Still River'),
            text: String(data.text ?? ''),
            beenThereCount: Number(data.beenThereCount ?? 0),
            createdAt: data.createdAt ?? null,
          };
        })
        .sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0));
      setRepliesByPost((prev) => ({ ...prev, [postId]: list }));
    } catch (err) {
      setReplyError(getFriendlyWallError(err));
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch {
        // logged
      }
    } finally {
      setLoadingRepliesId(null);
    }
  };

  const toggleOpenReplies = (postId: string) => {
    setReplyError('');
    setReplyCrisis(false);
    setReplyDraft('');
    if (openRepliesId === postId) {
      setOpenRepliesId(null);
      return;
    }
    setOpenRepliesId(postId);
    void loadReplies(postId);
  };

  const handleSendReply = async (post: WallPostDoc) => {
    if (!uid) return;
    setReplyError('');
    setReplyCrisis(false);
    const check = checkWallSafety(replyDraft, 2, 500);
    if (!check.ok) {
      if (check.kind === 'crisis') {
        setReplyCrisis(true);
      } else {
        setReplyError(check.message ?? 'Please check your reply before sending.');
      }
      return;
    }

    setSendingReply(true);
    const replyId = sanitizeWallId('rep');
    const path = `wallPosts/${post.id}/replies/${replyId}`;
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'wallPosts', post.id, 'replies', replyId), {
        authorId: uid,
        alias,
        text: replyDraft.trim(),
        beenThereCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'wallPosts', post.id), {
        replyCount: post.replyCount + 1,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setReplyDraft('');
      await loadReplies(post.id);
    } catch (err) {
      setReplyError(getFriendlyWallError(err));
      try {
        handleFirestoreError(err, OperationType.CREATE, path);
      } catch {
        // logged
      }
    } finally {
      setSendingReply(false);
    }
  };

  const handleToggleReplyBeenThere = async (postId: string, reply: WallReplyDoc) => {
    if (!uid) return;
    const key = `${postId}_${reply.id}`;
    const btRef = doc(db, 'wallPosts', postId, 'replies', reply.id, 'beenThere', uid);
    const repRef = doc(db, 'wallPosts', postId, 'replies', reply.id);
    try {
      let hasIt = myReplyBeenThere[key];
      if (hasIt === undefined) {
        const snap = await getDoc(btRef);
        hasIt = snap.exists();
      }
      const batch = writeBatch(db);
      if (hasIt) {
        batch.delete(btRef);
        batch.update(repRef, {
          beenThereCount: Math.max(0, reply.beenThereCount - 1),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        setMyReplyBeenThere((prev) => ({ ...prev, [key]: false }));
      } else {
        batch.set(btRef, { userId: uid, createdAt: serverTimestamp() });
        batch.update(repRef, {
          beenThereCount: reply.beenThereCount + 1,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        setMyReplyBeenThere((prev) => ({ ...prev, [key]: true }));
      }
      await loadReplies(postId);
    } catch (err) {
      setReplyError(getFriendlyWallError(err));
      try {
        handleFirestoreError(err, OperationType.WRITE, btRef.path);
      } catch {
        // logged
      }
    }
  };

  const handleDeleteReply = async (postId: string, replyId: string) => {
    const path = `wallPosts/${postId}/replies/${replyId}`;
    try {
      await deleteDoc(doc(db, 'wallPosts', postId, 'replies', replyId));
      setRepliesByPost((prev) => ({
        ...prev,
        [postId]: (prev[postId] ?? []).filter((r) => r.id !== replyId),
      }));
    } catch (err) {
      setReplyError(getFriendlyWallError(err));
      try {
        handleFirestoreError(err, OperationType.DELETE, path);
      } catch {
        // logged
      }
    }
  };

  const handleReportPost = async (post: WallPostDoc, reason: WallReportReason) => {
    if (!uid) return;
    setReportingPostId(null);
    setFeedError('');
    const reportRef = doc(db, 'wallPosts', post.id, 'reports', uid);
    const postRef = doc(db, 'wallPosts', post.id);
    try {
      const existingSnap = await getDoc(reportRef);
      if (existingSnap.exists()) {
        setReportedIds((prev) => ({ ...prev, [post.id]: true }));
        flashNotice('You have already reported this post.');
        return;
      }
      const nextCount = post.reportCount + 1;
      const nextStatus = nextCount >= 3 ? 'hidden' : 'visible';
      const batch = writeBatch(db);
      batch.set(reportRef, { userId: uid, reason, createdAt: serverTimestamp() });
      batch.update(postRef, {
        reportCount: nextCount,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setReportedIds((prev) => ({ ...prev, [post.id]: true }));
      flashNotice(
        nextStatus === 'hidden'
          ? 'Thank you. This post has been hidden for review.'
          : 'Report saved. Three reports automatically hide a post for review.'
      );
    } catch (err) {
      setFeedError(getFriendlyWallError(err));
      try {
        handleFirestoreError(err, OperationType.WRITE, reportRef.path);
      } catch {
        // logged
      }
    }
  };

  const handleDeletePost = async (postId: string) => {
    setConfirmDeletePostId(null);
    const path = `wallPosts/${postId}`;
    try {
      await deleteDoc(doc(db, 'wallPosts', postId));
      flashNotice('Your post was taken back from the Wall.');
    } catch (err) {
      setFeedError(getFriendlyWallError(err));
      try {
        handleFirestoreError(err, OperationType.DELETE, path);
      } catch {
        // logged
      }
    }
  };

  return (
    <section id="aura-wall" className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1 max-w-2xl">
          <h2 className="font-display text-2xl sm:text-3xl font-normal">The Wall: sharing without a name</h2>
          <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
            Reading what others are carrying can make a heavy day feel less lonely. Phone numbers, links, and handles are blocked, and posts with 3 reports are hidden automatically.
          </p>
        </div>
        {user && (
          <button
            type="button"
            onClick={() => {
              setComposerOpen((v) => !v);
              setPostError('');
              setPostCrisis(false);
            }}
            className="min-h-[42px] px-5 rounded-xl text-sm font-semibold cursor-pointer aura-btn-press self-start sm:self-auto shrink-0"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            {composerOpen ? 'Close note' : 'Share anonymously'}
          </button>
        )}
      </div>

      {/* Sign-in gate (Google Sign-In only; real identity never shown on Wall) */}
      {!authReady ? (
        <div className="aura-card p-6 text-sm" style={{ color: 'var(--ink-muted)' }}>
          Opening the Wall…
        </div>
      ) : !user ? (
        <div className="aura-card p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--accent)' }}>
              <ShieldCheck className="h-4 w-4" />
              <span>Anonymous on the Wall · Protected from spam</span>
            </div>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--ink)' }}>
              To read and share on the Wall, sign in quietly with Google. This is only to stop spam and let you delete your own posts — your real name and email are <strong>never</strong> shown here. You appear under a random name like <strong>{alias}</strong>.
            </p>
            <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
              Your private Journal, Calm tools, and Therapy notes always stay on your device without needing an account.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignIn}
            disabled={signingIn}
            className="min-h-[46px] px-6 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-50 aura-btn-press shrink-0"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            {signingIn ? 'Opening…' : 'Enter the Wall'}
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Active alias bar */}
          <div className="aura-card-muted px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <span style={{ color: 'var(--ink-muted)' }}>
                Posting anonymously as <strong style={{ color: 'var(--ink)' }}>{alias}</strong>
              </span>
              <button
                type="button"
                onClick={handleShuffleAlias}
                className="min-h-[30px] px-2.5 rounded-lg border inline-flex items-center gap-1 font-medium cursor-pointer"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)', color: 'var(--ink-muted)' }}
              >
                <Shuffle className="h-3 w-3" />
                <span>New name</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="min-h-[30px] px-2.5 rounded-lg inline-flex items-center gap-1 font-medium cursor-pointer"
              style={{ color: 'var(--ink-subtle)' }}
            >
              <LogOut className="h-3 w-3" />
              <span>Sign out of Wall</span>
            </button>
          </div>

          {/* Anonymous Post Composer */}
          {composerOpen && (
            <form onSubmit={handleCreatePost} className="aura-card p-6 space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
                  Topic
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {WALL_TOPICS.map((t) => {
                    const active = postTopic === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setPostTopic(t)}
                        className="min-h-[34px] px-3 rounded-xl border text-xs font-medium cursor-pointer aura-btn-press"
                        style={{
                          borderColor: active ? 'var(--accent)' : 'var(--border)',
                          backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                          color: active ? 'var(--accent)' : 'var(--ink-muted)',
                        }}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
                  What would you like back?
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {WALL_SEEKING.map((opt) => {
                    const active = postSeeking === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setPostSeeking(opt)}
                        className="min-h-[34px] px-3 rounded-xl border text-xs font-medium cursor-pointer aura-btn-press"
                        style={{
                          borderColor: active ? 'var(--sky)' : 'var(--border)',
                          backgroundColor: active ? 'var(--sky-soft)' : 'var(--bg)',
                          color: active ? 'var(--sky-ink)' : 'var(--ink-muted)',
                        }}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <textarea
                  rows={4}
                  value={postText}
                  onChange={(e) => {
                    setPostText(e.target.value);
                    if (postError) setPostError('');
                    if (postCrisis) setPostCrisis(false);
                  }}
                  maxLength={800}
                  placeholder="Write what you’re carrying — no real names, phone numbers, links, or handles."
                  className="w-full rounded-2xl border p-4 text-sm leading-relaxed focus:outline-none resize-y"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
                />
                <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--ink-subtle)' }}>
                  <span>Checked before posting · Appears as {alias}</span>
                  <span className="tabular-nums">{postText.trim().length}/800</span>
                </div>
              </div>

              {postCrisis && (
                <div className="space-y-2">
                  <p className="text-xs font-medium" style={{ color: 'var(--crisis-ink)' }}>
                    Your words were kept completely private and were not posted to the Wall.
                  </p>
                  <CrisisBanner compact onOpenHelp={onOpenHelp} />
                </div>
              )}

              {postError && (
                <p className="text-xs font-medium" style={{ color: 'var(--crisis-ink)' }}>
                  {postError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="min-h-[40px] px-4 rounded-xl border text-xs cursor-pointer"
                  style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={posting || postText.trim().length < 8}
                  className="min-h-[40px] px-5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 aura-btn-press"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{posting ? 'Sharing…' : 'Post to the Wall'}</span>
                </button>
              </div>
            </form>
          )}

          {notice && (
            <p className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
              {notice}
            </p>
          )}

          {feedError && (
            <p className="text-xs font-medium" style={{ color: 'var(--crisis-ink)' }}>
              {feedError}
            </p>
          )}

          {/* Topic filter row */}
          <div className="flex flex-wrap gap-1.5">
            {(['All', ...WALL_TOPICS] as const).map((t) => {
              const active = topicFilter === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTopicFilter(t)}
                  className="min-h-[34px] px-3 rounded-lg text-xs font-medium cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent)' : 'var(--ink-muted)',
                  }}
                >
                  {t}
                </button>
              );
            })}
          </div>

          {/* Wall feed */}
          {loadingFeed ? (
            <div className="aura-card p-8 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>
              Loading quiet notes…
            </div>
          ) : visiblePosts.length === 0 ? (
            <div className="aura-card p-8 text-center space-y-2">
              <p className="font-display text-xl font-normal">Quiet here right now.</p>
              <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
                {topicFilter === 'All'
                  ? 'Be the first to put something down anonymously on the Wall.'
                  : `No visible notes under “${topicFilter}” yet.`}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {visiblePosts.map((post) => {
                const isMine = post.authorId === uid;
                const summary = emojiByPost[post.id] ?? { counts: [], mine: null };
                const pickerOpen = emojiPickerPostId === post.id;
                const repliesOpen = openRepliesId === post.id;
                const replies = repliesByPost[post.id] ?? [];

                return (
                  <article key={post.id} className="aura-card p-5 sm:p-6 space-y-4">
                    {/* Metadata row */}
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs" style={{ color: 'var(--ink-subtle)' }}>
                          <span className="font-semibold" style={{ color: 'var(--ink)' }}>
                            {post.alias}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{post.topic}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatWallTime(post.createdAt)}</span>
                          {isMine && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span style={{ color: 'var(--accent)' }}>Yours</span>
                            </>
                          )}
                        </div>
                        <p className="text-[11px] font-medium" style={{ color: 'var(--sky-ink)' }}>
                          Asking for: {post.seeking}
                        </p>
                      </div>

                      <div className="flex items-center gap-1">
                        {isMine ? (
                          confirmDeletePostId === post.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDeletePost(post.id)}
                                className="min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer"
                                style={{ backgroundColor: 'var(--crisis-bg)', color: 'var(--crisis-ink)' }}
                              >
                                Take back
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeletePostId(null)}
                                className="min-h-[32px] px-2 text-[11px] cursor-pointer"
                                style={{ color: 'var(--ink-subtle)' }}
                              >
                                Keep
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePostId(post.id)}
                              className="min-h-[34px] px-2.5 rounded-lg text-xs inline-flex items-center gap-1 cursor-pointer"
                              style={{ color: 'var(--ink-subtle)' }}
                              aria-label="Take back post"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">Take back</span>
                            </button>
                          )
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setReportingPostId((cur) => (cur === post.id ? null : post.id))
                            }
                            disabled={reportedIds[post.id]}
                            className="min-h-[34px] px-2.5 rounded-lg text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            style={{ color: 'var(--ink-subtle)' }}
                            aria-label="Report post"
                          >
                            <Flag className="h-3.5 w-3.5" />
                            <span>{reportedIds[post.id] ? 'Reported' : 'Report'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Inline report picker */}
                    {reportingPostId === post.id && (
                      <div
                        className="rounded-xl border p-3.5 space-y-2"
                        style={{ backgroundColor: 'var(--warn-bg)', borderColor: 'var(--warn-border)' }}
                      >
                        <p className="text-xs font-medium" style={{ color: 'var(--warn-ink)' }}>
                          Why are you reporting this? Three reports hide a post until it is reviewed.
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {WALL_REPORT_REASONS.map((r) => (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => handleReportPost(post, r.id)}
                              className="min-h-[32px] px-3 rounded-lg border text-xs font-medium cursor-pointer"
                              style={{
                                borderColor: 'var(--warn-border)',
                                backgroundColor: 'var(--surface)',
                                color: 'var(--warn-ink)',
                              }}
                            >
                              {r.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Body text */}
                    <p className="text-sm sm:text-[15px] leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--ink)' }}>
                      {post.text}
                    </p>

                    {/* Dynamic phone-keyboard emoji reactions + replies trigger */}
                    <div className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {summary.counts.map((item) => {
                            const active = summary.mine === item.emoji;
                            return (
                              <button
                                key={item.emoji}
                                type="button"
                                disabled={reactingId === post.id}
                                onClick={() => handleSetEmojiReaction(post.id, item.emoji)}
                                aria-label={`React with ${item.emoji}, ${item.count}`}
                                className="min-h-[34px] px-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer aura-btn-press disabled:opacity-60"
                                style={{
                                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                                  color: active ? 'var(--accent)' : 'var(--ink-muted)',
                                }}
                              >
                                <span className="text-base leading-none" aria-hidden="true">{item.emoji}</span>
                                <span className="tabular-nums font-semibold">{item.count}</span>
                              </button>
                            );
                          })}

                          <button
                            type="button"
                            onClick={() => {
                              setEmojiError('');
                              setEmojiInput('');
                              setEmojiPickerPostId((cur) => (cur === post.id ? null : post.id));
                            }}
                            aria-label={summary.mine ? 'Change your emoji reaction' : 'Add an emoji reaction'}
                            className="min-h-[34px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer aura-btn-press"
                            style={{
                              borderColor: pickerOpen ? 'var(--accent)' : 'var(--border)',
                              backgroundColor: pickerOpen ? 'var(--accent-soft)' : 'var(--bg)',
                              color: pickerOpen ? 'var(--accent)' : 'var(--ink-muted)',
                            }}
                          >
                            <SmilePlus className="h-3.5 w-3.5" />
                            <span>{summary.mine ? 'Change' : 'React'}</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleOpenReplies(post.id)}
                          className="min-h-[34px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                          style={{
                            borderColor: repliesOpen ? 'var(--accent)' : 'var(--border)',
                            color: repliesOpen ? 'var(--accent)' : 'var(--ink-muted)',
                          }}
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span className="tabular-nums">
                            {post.replyCount} {post.replyCount === 1 ? 'reply' : 'replies'}
                          </span>
                        </button>
                      </div>

                      {pickerOpen && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const em = extractSingleEmoji(emojiInput);
                            if (!em) {
                              setEmojiError('Pick one emoji from your keyboard.');
                              return;
                            }
                            void handleSetEmojiReaction(post.id, em);
                          }}
                          className="flex flex-wrap items-center gap-2 rounded-xl border p-2.5"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border-subtle)' }}
                        >
                          <input
                            type="text"
                            autoFocus
                            value={emojiInput}
                            onChange={(e) => {
                              const val = e.target.value;
                              setEmojiError('');
                              setEmojiInput(val);
                              const em = extractSingleEmoji(val);
                              if (em) {
                                void handleSetEmojiReaction(post.id, em);
                              }
                            }}
                            placeholder="Use your emoji keyboard…"
                            className="min-h-[36px] flex-1 min-w-[160px] rounded-lg border px-3 text-sm focus:outline-none"
                            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}
                          />
                          <button
                            type="submit"
                            disabled={reactingId === post.id}
                            className="min-h-[36px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer"
                            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                          >
                            Add
                          </button>
                          {summary.mine && (
                            <button
                              type="button"
                              onClick={() => void handleSetEmojiReaction(post.id, summary.mine!)}
                              className="min-h-[36px] px-2.5 text-xs cursor-pointer"
                              style={{ color: 'var(--ink-subtle)' }}
                            >
                              Remove
                            </button>
                          )}
                          {emojiError && (
                            <p className="w-full text-[11px]" style={{ color: 'var(--crisis-ink)' }}>
                              {emojiError}
                            </p>
                          )}
                        </form>
                      )}
                    </div>

                    {/* Expanded Replies section */}
                    {repliesOpen && (
                      <div
                        className="rounded-2xl p-4 space-y-3"
                        style={{ backgroundColor: 'var(--bg)' }}
                      >
                        {loadingRepliesId === post.id ? (
                          <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
                            Loading replies…
                          </p>
                        ) : replies.length === 0 ? (
                          <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
                            No replies yet. A kind, honest sentence can go a long way.
                          </p>
                        ) : (
                          <div className="space-y-3">
                            {replies.map((rep) => {
                              const btKey = `${post.id}_${rep.id}`;
                              const btActive = myReplyBeenThere[btKey];
                              return (
                                <div
                                  key={rep.id}
                                  className="rounded-xl border p-3.5 space-y-2"
                                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border-subtle)' }}
                                >
                                  <div className="flex items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--ink-subtle)' }}>
                                    <span>
                                      <strong style={{ color: 'var(--ink)' }}>{rep.alias}</strong> · {formatWallTime(rep.createdAt)}
                                    </span>
                                    {rep.authorId === uid && (
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteReply(post.id, rep.id)}
                                        className="cursor-pointer underline underline-offset-2"
                                      >
                                        Delete
                                      </button>
                                    )}
                                  </div>
                                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{rep.text}</p>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleReplyBeenThere(post.id, rep)}
                                    title="Been there"
                                    aria-label={`Been there${rep.beenThereCount > 0 ? `, ${rep.beenThereCount}` : ''}`}
                                    className="min-h-[28px] px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                                    style={{
                                      borderColor: btActive ? 'var(--accent)' : 'var(--border)',
                                      backgroundColor: btActive ? 'var(--accent-soft)' : 'transparent',
                                      color: btActive ? 'var(--accent)' : 'var(--ink-muted)',
                                    }}
                                  >
                                    <span aria-hidden="true">🤝</span>
                                    {rep.beenThereCount > 0 && <span className="tabular-nums">{rep.beenThereCount}</span>}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {replyCrisis && (
                          <div className="space-y-2">
                            <p className="text-xs font-medium" style={{ color: 'var(--crisis-ink)' }}>
                              Kept private — not posted. Support is open right now.
                            </p>
                            <CrisisBanner compact onOpenHelp={onOpenHelp} />
                          </div>
                        )}

                        {replyError && (
                          <p className="text-xs font-medium" style={{ color: 'var(--crisis-ink)' }}>
                            {replyError}
                          </p>
                        )}

                        <div className="flex gap-2 pt-1">
                          <input
                            type="text"
                            value={replyDraft}
                            onChange={(e) => {
                              setReplyDraft(e.target.value);
                              if (replyError) setReplyError('');
                              if (replyCrisis) setReplyCrisis(false);
                            }}
                            maxLength={500}
                            placeholder={`Reply kindly as ${alias}…`}
                            className="min-h-[40px] flex-1 rounded-xl border px-3 text-xs focus:outline-none"
                            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}
                          />
                          <button
                            type="button"
                            disabled={sendingReply || replyDraft.trim().length < 2}
                            onClick={() => handleSendReply(post)}
                            className="min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-40 aura-btn-press"
                            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                          >
                            {sendingReply ? '…' : 'Send'}
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-subtle)' }}>
            The Wall is peer space, not therapy or emergency care. Aura does not guarantee someone is watching around the clock — if you need urgent help, call Tele-MANAS (14416) or Emergency (112).
          </p>
        </div>
      )}
    </section>
  );
};
