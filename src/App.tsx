import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Calendar, HandHeart, HeartHandshake, MapPin, Video } from 'lucide-react';
import { DailyVerseWidget } from './components/DailyVerseWidget';
import { EditMinistriesModal } from './components/EditMinistriesModal';
import { EditScheduleModal } from './components/EditScheduleModal';
import { EditSiteModal } from './components/EditSiteModal';
import { EventsBoard } from './components/EventsBoard';
import { FellowshipDetailPage } from './components/FellowshipDetailPage';
import { FellowshipMemberModal } from './components/FellowshipMemberModal';
import { FellowshipsDirectoryPage } from './components/FellowshipsDirectoryPage';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeroSpotlight } from './components/HeroSpotlight';
import { LocationMap } from './components/LocationMap';
import { MinistriesSection } from './components/MinistriesSection';
import { MpesaSection } from './components/MpesaSection';
import { PostAnnouncementModal } from './components/PostAnnouncementModal';
import { PrayerWallSection } from './components/PrayerWallSection';
import { ServiceScheduleAndAbout } from './components/ServiceScheduleAndAbout';
import { ShareModal } from './components/ShareModal';
import { SubPageBanner } from './components/SubPageBanner';
import { UploadVideoModal } from './components/UploadVideoModal';
import { VideoGallery } from './components/VideoGallery';
import { VideoPlayerModal } from './components/VideoPlayerModal';
import { isValidImageUrl } from './lib/photoUpload';
import { getRouteTitle, parseRoute } from './lib/router';
import type { AppRoute } from './lib/router';
import type { SharePayload } from './lib/shareUtils';
import { CHURCH_LOGO_URL, SANCTUARY_IMAGES } from './lib/videoUtils';
import {
  auth,
  checkIsUserAdmin,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import {
  DEFAULT_MINISTRIES,
  DEFAULT_MPESA_CONFIG,
  DEFAULT_SERVICES,
  DEFAULT_SITE_CONFIG,
} from './types/media';
import type {
  AnnouncementRecord,
  AnnouncementType,
  MinistryItem,
  MpesaConfig,
  MpesaMode,
  PrayerCategory,
  PrayerRequestRecord,
  PrayerStatus,
  PrayerVisibility,
  ServiceScheduleItem,
  SiteConfig,
  VideoCategory,
  VideoRecord,
  VideoSourceType,
  VisibilityStatus,
} from './types/media';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [videos, setVideos] = useState<VideoRecord[]>([]);
  const [videosLoading, setVideosLoading] = useState(true);

  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [announcementsLoading, setAnnouncementsLoading] = useState(true);

  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [mpesaConfig, setMpesaConfig] = useState<MpesaConfig>(DEFAULT_MPESA_CONFIG);
  const [storedServices, setStoredServices] = useState<ServiceScheduleItem[]>([]);
  const [storedMinistries, setStoredMinistries] = useState<MinistryItem[]>([]);
  const [prayerRequests, setPrayerRequests] = useState<PrayerRequestRecord[]>([]);
  const [prayersLoading, setPrayersLoading] = useState(true);

  const [activeVideoId, setActiveVideoId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('video');
  });

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState<VideoRecord | null>(null);

  const [announcementModalOpen, setAnnouncementModalOpen] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<AnnouncementRecord | null>(null);

  const [editSiteOpen, setEditSiteOpen] = useState(false);
  const [editScheduleOpen, setEditScheduleOpen] = useState(false);
  const [editMinistriesOpen, setEditMinistriesOpen] = useState(false);
  const [addMemberModalOpen, setAddMemberModalOpen] = useState(false);
  const [memberToast, setMemberToast] = useState('');

  const [authNotice, setAuthNotice] = useState('');
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [sharePayload, setSharePayload] = useState<SharePayload | null>(null);
  const [highlightedEventId, setHighlightedEventId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('event');
  });
  const [currentRoute, setCurrentRoute] = useState<AppRoute>(() =>
    parseRoute(window.location.pathname)
  );
  const [initialVerseId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('verse');
  });

  // Sync route state with browser Back / Forward buttons
  useEffect(() => {
    const handlePopState = () => {
      setCurrentRoute(parseRoute(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateTo = (path: string) => {
    const [rawPath, hashPart] = path.split('#');
    const cleanPath = rawPath || '/';
    const nextUrl = hashPart ? `${cleanPath}#${hashPart}` : cleanPath;
    if (window.location.pathname !== cleanPath || window.location.hash !== (hashPart ? `#${hashPart}` : '')) {
      window.history.pushState({}, '', nextUrl);
    }
    const nextRoute = parseRoute(cleanPath);
    setCurrentRoute(nextRoute);
    if (hashPart) {
      window.setTimeout(() => {
        const target = document.getElementById(hashPart);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const openFellowshipPage = (id: string) => {
    navigateTo(`/fellowships/${encodeURIComponent(id)}`);
  };

  // Listen for Google Maps Platform quota/auth events at top level so state persists
  useEffect(() => {
    const handleQuotaExceeded = () => {
      setMapsQuotaExceeded(true);
    };
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    };
  }, []);

  // Auth Readiness Gate & Single-Admin Verification
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        const adminStatus = await checkIsUserAdmin(
          nextUser.uid,
          nextUser.email,
          nextUser.emailVerified
        );
        setIsAdmin(adminStatus);
      } else {
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Subscribe to Videos
  useEffect(() => {
    if (!authReady) return;
    setVideosLoading(true);
    const path = 'videos';
    const q = isAdmin
      ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(48))
      : query(collection(db, path), where('visibility', '==', 'published'), limit(48));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: VideoRecord[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: String(data.title || ''),
              description: String(data.description || ''),
              speaker: String(data.speaker || ''),
              category: (data.category || 'Sunday Service') as VideoCategory,
              series: String(data.series || ''),
              sourceType: (data.sourceType || 'youtube') as VideoSourceType,
              videoUrl: String(data.videoUrl || ''),
              thumbnailUrl: String(data.thumbnailUrl || ''),
              duration: String(data.duration || '0:00'),
              serviceDate: String(data.serviceDate || ''),
              visibility: (data.visibility || 'published') as VisibilityStatus,
              featured: Boolean(data.featured),
              amenCount: typeof data.amenCount === 'number' ? data.amenCount : 0,
              authorUid: String(data.authorUid || ''),
              authorName: String(data.authorName || ''),
              createdAtMs:
                typeof data.createdAt?.toMillis === 'function'
                  ? data.createdAt.toMillis()
                  : Date.now(),
              updatedAtMs:
                typeof data.updatedAt?.toMillis === 'function'
                  ? data.updatedAt.toMillis()
                  : Date.now(),
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setVideos(list);
        setVideosLoading(false);
      },
      (err) => {
        setVideosLoading(false);
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [authReady, isAdmin]);

  // Subscribe to Events & Announcements Board
  useEffect(() => {
    if (!authReady) return;
    setAnnouncementsLoading(true);
    const path = 'announcements';
    const q = isAdmin
      ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(30))
      : query(collection(db, path), where('visibility', '==', 'published'), limit(30));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: AnnouncementRecord[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: String(data.title || ''),
              body: String(data.body || ''),
              type: (data.type || 'Announcement') as AnnouncementType,
              eventDate: String(data.eventDate || ''),
              eventTime: String(data.eventTime || ''),
              location: String(data.location || ''),
              photoUrl: data.photoUrl ? String(data.photoUrl) : '',
              pinned: Boolean(data.pinned),
              visibility: (data.visibility || 'published') as VisibilityStatus,
              rsvpCount: typeof data.rsvpCount === 'number' ? data.rsvpCount : 0,
              authorUid: String(data.authorUid || ''),
              authorName: String(data.authorName || ''),
              createdAtMs:
                typeof data.createdAt?.toMillis === 'function'
                  ? data.createdAt.toMillis()
                  : Date.now(),
              updatedAtMs:
                typeof data.updatedAt?.toMillis === 'function'
                  ? data.updatedAt.toMillis()
                  : Date.now(),
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setAnnouncements(list);
        setAnnouncementsLoading(false);
      },
      (err) => {
        setAnnouncementsLoading(false);
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [authReady, isAdmin]);

  // Subscribe to Editable Site Config (/siteConfig/sanctuary)
  useEffect(() => {
    if (!authReady) return;
    const path = 'siteConfig/sanctuary';
    const unsubscribe = onSnapshot(
      doc(db, 'siteConfig', 'sanctuary'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setSiteConfig({
            heroKicker: String(data.heroKicker || DEFAULT_SITE_CONFIG.heroKicker),
            heroTitle: String(data.heroTitle || DEFAULT_SITE_CONFIG.heroTitle),
            heroSubtitle: String(data.heroSubtitle || DEFAULT_SITE_CONFIG.heroSubtitle),
            sundaySummary: String(data.sundaySummary || DEFAULT_SITE_CONFIG.sundaySummary),
            midweekSummary: String(data.midweekSummary || DEFAULT_SITE_CONFIG.midweekSummary),
            aboutTitle: String(data.aboutTitle || DEFAULT_SITE_CONFIG.aboutTitle),
            aboutBody1: String(data.aboutBody1 || DEFAULT_SITE_CONFIG.aboutBody1),
            aboutBody2:
              data.aboutBody2 !== undefined
                ? String(data.aboutBody2)
                : DEFAULT_SITE_CONFIG.aboutBody2,
            heroPhotoUrl:
              typeof data.heroPhotoUrl === 'string' && isValidImageUrl(data.heroPhotoUrl)
                ? data.heroPhotoUrl.trim()
                : '',
            logoUrl:
              typeof data.logoUrl === 'string' && isValidImageUrl(data.logoUrl)
                ? data.logoUrl.trim()
                : '',
          });
        } else {
          setSiteConfig(DEFAULT_SITE_CONFIG);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, path);
      }
    );
    return unsubscribe;
  }, [authReady]);

  // Subscribe to Public Lipa na M-Pesa Config (/siteConfig/mpesa)
  useEffect(() => {
    if (!authReady) return;
    const path = 'siteConfig/mpesa';
    const unsubscribe = onSnapshot(
      doc(db, 'siteConfig', 'mpesa'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const rawNumber = String(data.businessNumber ?? '').trim();
          const hasStoredNumber = rawNumber.length > 0;
          const modeRaw = String(data.mode || DEFAULT_MPESA_CONFIG.mode);
          const mode: MpesaMode = !hasStoredNumber
            ? DEFAULT_MPESA_CONFIG.mode
            : modeRaw === 'till' || modeRaw === 'pochi' || modeRaw === 'paybill'
              ? modeRaw
              : DEFAULT_MPESA_CONFIG.mode;
          const parsedPurposes = Array.isArray(data.purposes)
            ? data.purposes.map((p: unknown) => String(p).trim()).filter(Boolean)
            : [];
          const parsedAmounts = Array.isArray(data.amountPresets)
            ? data.amountPresets
                .map((n: unknown) => Math.round(Number(n)))
                .filter((n: number) => Number.isFinite(n) && n >= 1 && n <= 150000)
            : [];
          setMpesaConfig({
            enabled: typeof data.enabled === 'boolean' ? data.enabled : DEFAULT_MPESA_CONFIG.enabled,
            stkEnabled:
              typeof data.stkEnabled === 'boolean'
                ? data.stkEnabled
                : DEFAULT_MPESA_CONFIG.stkEnabled,
            mode,
            businessNumber: hasStoredNumber ? rawNumber : DEFAULT_MPESA_CONFIG.businessNumber,
            accountFormat: String(data.accountFormat ?? DEFAULT_MPESA_CONFIG.accountFormat),
            treasuryNote: String(data.treasuryNote ?? DEFAULT_MPESA_CONFIG.treasuryNote),
            sectionKicker:
              typeof data.sectionKicker === 'string' && data.sectionKicker.trim()
                ? data.sectionKicker.trim()
                : DEFAULT_MPESA_CONFIG.sectionKicker,
            sectionTitle:
              typeof data.sectionTitle === 'string' && data.sectionTitle.trim()
                ? data.sectionTitle.trim()
                : DEFAULT_MPESA_CONFIG.sectionTitle,
            sectionSubtitle:
              typeof data.sectionSubtitle === 'string'
                ? data.sectionSubtitle
                : DEFAULT_MPESA_CONFIG.sectionSubtitle,
            purposes: parsedPurposes.length > 0 ? parsedPurposes : DEFAULT_MPESA_CONFIG.purposes,
            amountPresets:
              parsedAmounts.length > 0 ? parsedAmounts : DEFAULT_MPESA_CONFIG.amountPresets,
          });
        } else {
          setMpesaConfig(DEFAULT_MPESA_CONFIG);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, path);
      }
    );
    return unsubscribe;
  }, [authReady]);

  // Subscribe to Editable Weekly Service Schedule (/services)
  useEffect(() => {
    if (!authReady) return;
    const path = 'services';
    const q = query(collection(db, path), where('active', '==', true), limit(12));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: ServiceScheduleItem[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              day: String(data.day || ''),
              time: String(data.time || ''),
              focus: String(data.focus || ''),
              sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 0,
              active: Boolean(data.active),
            };
          })
          .sort((a, b) => a.sortOrder - b.sortOrder);
        setStoredServices(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );
    return unsubscribe;
  }, [authReady]);

  // Subscribe to Editable Ministries (/ministries)
  useEffect(() => {
    if (!authReady) return;
    const path = 'ministries';
    const q = query(collection(db, path), where('active', '==', true), limit(12));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: MinistryItem[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name: String(data.name || ''),
              summary: String(data.summary || ''),
              leaderName: String(data.leaderName || ''),
              meetingTime: String(data.meetingTime || ''),
              location: String(data.location || ''),
              photoUrl:
                typeof data.photoUrl === 'string' && isValidImageUrl(data.photoUrl)
                  ? data.photoUrl.trim()
                  : '',
              sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 0,
              active: Boolean(data.active),
            };
          })
          .sort((a, b) => a.sortOrder - b.sortOrder);
        setStoredMinistries(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );
    return unsubscribe;
  }, [authReady]);

  // Subscribe to Prayer Requests Wall (/prayerRequests)
  useEffect(() => {
    if (!authReady) return;
    setPrayersLoading(true);
    const path = 'prayerRequests';
    const q = isAdmin
      ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(40))
      : query(collection(db, path), where('visibility', '==', 'public'), limit(40));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: PrayerRequestRecord[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: String(data.title || ''),
              message: String(data.message || ''),
              category: (data.category || 'Guidance') as PrayerCategory,
              requesterName: String(data.requesterName || 'Anonymous'),
              contactInfo: String(data.contactInfo || ''),
              isAnonymous: Boolean(data.isAnonymous),
              visibility: (data.visibility || 'public') as PrayerVisibility,
              status: (data.status || 'open') as PrayerStatus,
              prayerCount: typeof data.prayerCount === 'number' ? data.prayerCount : 0,
              authorUid: String(data.authorUid || ''),
              createdAtMs:
                typeof data.createdAt?.toMillis === 'function'
                  ? data.createdAt.toMillis()
                  : Date.now(),
              updatedAtMs:
                typeof data.updatedAt?.toMillis === 'function'
                  ? data.updatedAt.toMillis()
                  : Date.now(),
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setPrayerRequests(list);
        setPrayersLoading(false);
      },
      (err) => {
        setPrayersLoading(false);
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );
    return unsubscribe;
  }, [authReady, isAdmin]);

  const effectiveServices = storedServices.length > 0 ? storedServices : DEFAULT_SERVICES;
  const effectiveMinistries = storedMinistries.length > 0 ? storedMinistries : DEFAULT_MINISTRIES;
  const effectiveLogoUrl =
    siteConfig.logoUrl && siteConfig.logoUrl.trim() && isValidImageUrl(siteConfig.logoUrl)
      ? siteConfig.logoUrl.trim()
      : CHURCH_LOGO_URL;
  const effectiveHeroPhotoUrl =
    siteConfig.heroPhotoUrl &&
    siteConfig.heroPhotoUrl.trim() &&
    isValidImageUrl(siteConfig.heroPhotoUrl)
      ? siteConfig.heroPhotoUrl.trim()
      : SANCTUARY_IMAGES.hero;

  const publishedVideos = useMemo(
    () => videos.filter((v) => v.visibility === 'published'),
    [videos]
  );

  const publishedAnnouncements = useMemo(
    () => announcements.filter((a) => a.visibility === 'published'),
    [announcements]
  );

  const featuredVideo = useMemo(() => {
    const explicitlyFeatured = publishedVideos.find((v) => v.featured);
    return explicitlyFeatured || publishedVideos[0] || null;
  }, [publishedVideos]);

  const activeVideo = useMemo(
    () => videos.find((v) => v.id === activeVideoId) || null,
    [videos, activeVideoId]
  );

  // Scroll to deep-linked event card (?event=<id>) once announcements finish loading
  useEffect(() => {
    if (!highlightedEventId || announcementsLoading) return;
    const el = document.getElementById(`event-${highlightedEventId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const timer = window.setTimeout(() => setHighlightedEventId(null), 5000);
      return () => window.clearTimeout(timer);
    }
  }, [highlightedEventId, announcementsLoading, announcements.length]);

  const activeFellowship = useMemo(() => {
    if (currentRoute.name !== 'fellowship-detail') return null;
    return effectiveMinistries.find((m) => m.id === currentRoute.id) || null;
  }, [currentRoute, effectiveMinistries]);

  // Keep page title and OpenGraph/Twitter meta tags synchronized with current view
  useEffect(() => {
    const defaultDesc =
      'Watch sermons, worship sessions, explore our fellowship pages, and stay updated with events and service times at Full Gospel Churches of Kenya — Shiloh Sanctuary, Nakuru.';
    const routeTitle = getRouteTitle(currentRoute, activeFellowship?.name);
    const title = activeVideo ? `${activeVideo.title} — FGCK Shiloh Nakuru` : routeTitle;
    const description = activeVideo
      ? activeVideo.description ||
        `Watch "${activeVideo.title}" by ${activeVideo.speaker} at FGCK Shiloh Nakuru.`
      : activeFellowship
        ? activeFellowship.summary
        : defaultDesc;
    const url = activeVideo
      ? `${window.location.origin}${window.location.pathname}?video=${encodeURIComponent(activeVideo.id)}`
      : `${window.location.origin}${window.location.pathname}`;

    document.title = title;
    const setMeta = (selector: string, content: string) => {
      const node = document.querySelector(selector);
      if (node) node.setAttribute('content', content);
    };
    setMeta('meta[name="description"]', description);
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', description);
    setMeta('meta[property="og:url"]', url);
    setMeta('meta[name="twitter:title"]', title);
    setMeta('meta[name="twitter:description"]', description);
  }, [activeVideo, currentRoute, activeFellowship]);

  const handleSignIn = async () => {
    setAuthNotice('');
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in right now.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthNotice(msg);
      }
    }
  };

  const handleSignOut = async () => {
    setAuthNotice('');
    await signOutUser();
  };

  const handleOpenVideoPlayer = (video: VideoRecord) => {
    setActiveVideoId(video.id);
    const url = new URL(window.location.href);
    url.searchParams.set('video', video.id);
    window.history.replaceState({}, '', url.toString());
  };

  const handleCloseVideoPlayer = () => {
    setActiveVideoId(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('video');
    window.history.replaceState({}, '', url.toString());
  };

  const handleToggleFeatured = async (video: VideoRecord) => {
    const path = `videos/${video.id}`;
    try {
      await updateDoc(doc(db, 'videos', video.id), {
        featured: !video.featured,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDeleteVideo = async (video: VideoRecord) => {
    const path = `videos/${video.id}`;
    try {
      await deleteDoc(doc(db, 'videos', video.id));
      if (activeVideoId === video.id) {
        handleCloseVideoPlayer();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleTogglePinAnnouncement = async (item: AnnouncementRecord) => {
    const path = `announcements/${item.id}`;
    try {
      await updateDoc(doc(db, 'announcements', item.id), {
        pinned: !item.pinned,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDeleteAnnouncement = async (item: AnnouncementRecord) => {
    const path = `announcements/${item.id}`;
    try {
      await deleteDoc(doc(db, 'announcements', item.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <Header
        currentRoute={currentRoute}
        ministries={effectiveMinistries}
        logoUrl={effectiveLogoUrl}
        isSignedIn={Boolean(user)}
        isAdmin={isAdmin}
        authReady={authReady}
        onNavigate={navigateTo}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onOpenUpload={() => {
          setEditingVideo(null);
          setUploadModalOpen(true);
        }}
      />

      {authNotice && (
        <div className="bg-blue-50 border-b border-blue-200 px-5 py-2.5 text-center text-xs text-blue-900">
          {authNotice}
        </div>
      )}

      {memberToast && (
        <div className="bg-emerald-50 border-b border-emerald-200 px-5 py-2.5 text-center text-xs font-medium text-emerald-900">
          {memberToast}
        </div>
      )}

      <main className="flex-1">
        {currentRoute.name === 'fellowships' && (
          <FellowshipsDirectoryPage
            ministries={effectiveMinistries}
            isAdmin={isAdmin}
            onOpenFellowship={openFellowshipPage}
            onNavigate={navigateTo}
            onOpenEditMinistries={() => setEditMinistriesOpen(true)}
            onOpenAddMember={() => setAddMemberModalOpen(true)}
            onShare={setSharePayload}
          />
        )}

        {currentRoute.name === 'fellowship-detail' &&
          (activeFellowship ? (
            <FellowshipDetailPage
              ministry={activeFellowship}
              allMinistries={effectiveMinistries}
              storedMinistryIds={storedMinistries.map((m) => m.id)}
              videos={videos}
              announcements={announcements}
              user={user}
              isAdmin={isAdmin}
              onNavigate={navigateTo}
              onOpenFellowship={openFellowshipPage}
              onWatchVideo={handleOpenVideoPlayer}
              onShare={setSharePayload}
            />
          ) : (
            <FellowshipsDirectoryPage
              ministries={effectiveMinistries}
              isAdmin={isAdmin}
              onOpenFellowship={openFellowshipPage}
              onNavigate={navigateTo}
              onOpenEditMinistries={() => setEditMinistriesOpen(true)}
              onOpenAddMember={() => setAddMemberModalOpen(true)}
              onShare={setSharePayload}
            />
          ))}

        {currentRoute.name === 'videos' && (
          <>
            <SubPageBanner
              breadcrumbLabel="Videos"
              kicker="Digital Pulpit"
              title="Sermons, Praise & Worship Library"
              subtitle="Watch full Sunday messages, revival nights, youth teachings, and testimonies from FGCK Shiloh Nakuru."
              icon={<Video className="w-4 h-4" aria-hidden="true" />}
              onNavigateHome={() => navigateTo('/')}
            />
            <VideoGallery
              videos={videos}
              loading={videosLoading}
              isAdmin={isAdmin}
              onWatchVideo={handleOpenVideoPlayer}
              onOpenUpload={() => {
                setEditingVideo(null);
                setUploadModalOpen(true);
              }}
              onEditVideo={(video) => {
                setEditingVideo(video);
                setUploadModalOpen(true);
              }}
              onToggleFeatured={handleToggleFeatured}
              onDeleteVideo={handleDeleteVideo}
              onShare={setSharePayload}
            />
          </>
        )}

        {currentRoute.name === 'events' && (
          <>
            <SubPageBanner
              breadcrumbLabel="Events"
              kicker="Church Calendar"
              title="Upcoming Events & Announcements"
              subtitle="Stay up to date with upcoming worship gatherings, conferences, fellowship meetings, and church updates."
              gradientClass="from-[#0C4A6E] via-[#1D4ED8] to-[#4338CA]"
              icon={<Calendar className="w-4 h-4" aria-hidden="true" />}
              onNavigateHome={() => navigateTo('/')}
            />
            <EventsBoard
              announcements={announcements}
              loading={announcementsLoading}
              user={user}
              isAdmin={isAdmin}
              highlightedEventId={highlightedEventId}
              onRequestSignIn={handleSignIn}
              onOpenNewAnnouncement={() => {
                setEditingAnnouncement(null);
                setAnnouncementModalOpen(true);
              }}
              onEditAnnouncement={(item) => {
                setEditingAnnouncement(item);
                setAnnouncementModalOpen(true);
              }}
              onTogglePin={handleTogglePinAnnouncement}
              onDeleteAnnouncement={handleDeleteAnnouncement}
              onShare={setSharePayload}
            />
          </>
        )}

        {currentRoute.name === 'prayer' && (
          <>
            <SubPageBanner
              breadcrumbLabel="Prayer Wall"
              kicker="Intercession & Care"
              title="Prayer Request Wall"
              subtitle="Share a public praise report, stand in prayer with brothers and sisters, or send a private note to our pastoral team."
              gradientClass="from-[#0F172A] via-[#0F4C5C] to-[#0284C7]"
              icon={<HeartHandshake className="w-4 h-4" aria-hidden="true" />}
              onNavigateHome={() => navigateTo('/')}
            />
            <PrayerWallSection
              requests={prayerRequests}
              loading={prayersLoading}
              user={user}
              isAdmin={isAdmin}
              onRequestSignIn={handleSignIn}
              onShare={setSharePayload}
            />
          </>
        )}

        {currentRoute.name === 'give' && (
          <>
            <SubPageBanner
              breadcrumbLabel="Give"
              kicker="Generosity & Stewardship"
              title="Give via Lipa na M-Pesa"
              subtitle="Partner in worship, outreach, and community care at FGCK Shiloh Nakuru through phone prompt or Paybill/Till giving."
              gradientClass="from-[#064E3B] via-[#047857] to-[#0369A1]"
              icon={<HandHeart className="w-4 h-4" aria-hidden="true" />}
              onNavigateHome={() => navigateTo('/')}
            />
            <MpesaSection
              mpesaConfig={mpesaConfig}
              isAdmin={isAdmin}
              onShare={setSharePayload}
            />
          </>
        )}

        {currentRoute.name === 'visit' && (
          <>
            <SubPageBanner
              breadcrumbLabel="Visit"
              kicker="Plan Your Visit"
              title="Service Times, About & Directions"
              subtitle="We look forward to welcoming you and your family to Shiloh Sanctuary in Nakuru, Kenya."
              gradientClass="from-[#0B1F44] via-[#1E3A8A] to-[#0284C7]"
              icon={<MapPin className="w-4 h-4" aria-hidden="true" />}
              onNavigateHome={() => navigateTo('/')}
            />
            <ServiceScheduleAndAbout
              siteConfig={siteConfig}
              services={effectiveServices}
              isAdmin={isAdmin}
              onOpenEditSchedule={() => setEditScheduleOpen(true)}
              onOpenEditSite={() => setEditSiteOpen(true)}
              onShare={setSharePayload}
            />
            <LocationMap onShare={setSharePayload} />
          </>
        )}

        {currentRoute.name === 'home' && (
          <>
            <HeroSpotlight
              siteConfig={siteConfig}
              featuredVideo={featuredVideo}
              publishedVideosCount={publishedVideos.length}
              upcomingEventsCount={publishedAnnouncements.length}
              isAdmin={isAdmin}
              onWatchVideo={handleOpenVideoPlayer}
              onOpenUpload={() => {
                setEditingVideo(null);
                setUploadModalOpen(true);
              }}
              onOpenEditSite={() => setEditSiteOpen(true)}
              onShare={setSharePayload}
            />

            <DailyVerseWidget
              onShare={setSharePayload}
              initialVerseId={initialVerseId}
            />

            <VideoGallery
              videos={videos}
              loading={videosLoading}
              isAdmin={isAdmin}
              onWatchVideo={handleOpenVideoPlayer}
              onOpenUpload={() => {
                setEditingVideo(null);
                setUploadModalOpen(true);
              }}
              onEditVideo={(video) => {
                setEditingVideo(video);
                setUploadModalOpen(true);
              }}
              onToggleFeatured={handleToggleFeatured}
              onDeleteVideo={handleDeleteVideo}
              onShare={setSharePayload}
            />

            <EventsBoard
              announcements={announcements}
              loading={announcementsLoading}
              user={user}
              isAdmin={isAdmin}
              highlightedEventId={highlightedEventId}
              onRequestSignIn={handleSignIn}
              onOpenNewAnnouncement={() => {
                setEditingAnnouncement(null);
                setAnnouncementModalOpen(true);
              }}
              onEditAnnouncement={(item) => {
                setEditingAnnouncement(item);
                setAnnouncementModalOpen(true);
              }}
              onTogglePin={handleTogglePinAnnouncement}
              onDeleteAnnouncement={handleDeleteAnnouncement}
              onShare={setSharePayload}
            />

            <MinistriesSection
              ministries={effectiveMinistries}
              isAdmin={isAdmin}
              onOpenFellowship={openFellowshipPage}
              onViewAllFellowships={() => navigateTo('/fellowships')}
              onOpenEditMinistries={() => setEditMinistriesOpen(true)}
              onOpenAddMember={() => setAddMemberModalOpen(true)}
              onShare={setSharePayload}
            />

            <PrayerWallSection
              requests={prayerRequests}
              loading={prayersLoading}
              user={user}
              isAdmin={isAdmin}
              onRequestSignIn={handleSignIn}
              onShare={setSharePayload}
            />

            <MpesaSection
              mpesaConfig={mpesaConfig}
              isAdmin={isAdmin}
              onShare={setSharePayload}
            />

            <ServiceScheduleAndAbout
              siteConfig={siteConfig}
              services={effectiveServices}
              isAdmin={isAdmin}
              onOpenEditSchedule={() => setEditScheduleOpen(true)}
              onOpenEditSite={() => setEditSiteOpen(true)}
              onShare={setSharePayload}
            />

            <LocationMap onShare={setSharePayload} />
          </>
        )}
      </main>

      <Footer
        ministries={effectiveMinistries}
        logoUrl={effectiveLogoUrl}
        heroPhotoUrl={effectiveHeroPhotoUrl}
        isSignedIn={Boolean(user)}
        isAdmin={isAdmin}
        userEmail={user?.email || null}
        onNavigate={navigateTo}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onShare={setSharePayload}
      />

      {activeVideo && (
        <VideoPlayerModal
          video={activeVideo}
          user={user}
          isAdmin={isAdmin}
          onClose={handleCloseVideoPlayer}
          onRequestSignIn={handleSignIn}
          onShare={setSharePayload}
        />
      )}

      {sharePayload && (
        <ShareModal payload={sharePayload} onClose={() => setSharePayload(null)} />
      )}

      {uploadModalOpen && user && isAdmin && (
        <UploadVideoModal
          user={user}
          editingVideo={editingVideo}
          onClose={() => {
            setUploadModalOpen(false);
            setEditingVideo(null);
          }}
        />
      )}

      {announcementModalOpen && user && isAdmin && (
        <PostAnnouncementModal
          user={user}
          editingAnnouncement={editingAnnouncement}
          onClose={() => {
            setAnnouncementModalOpen(false);
            setEditingAnnouncement(null);
          }}
        />
      )}

      {editSiteOpen && user && isAdmin && (
        <EditSiteModal config={siteConfig} user={user} onClose={() => setEditSiteOpen(false)} />
      )}

      {editScheduleOpen && user && isAdmin && (
        <EditScheduleModal
          services={effectiveServices}
          storedIds={storedServices.map((s) => s.id)}
          onClose={() => setEditScheduleOpen(false)}
        />
      )}

      {editMinistriesOpen && user && isAdmin && (
        <EditMinistriesModal
          ministries={effectiveMinistries}
          storedIds={storedMinistries.map((m) => m.id)}
          user={user}
          onClose={() => setEditMinistriesOpen(false)}
        />
      )}

      {addMemberModalOpen && user && isAdmin && (
        <FellowshipMemberModal
          ministries={effectiveMinistries}
          storedMinistryIds={storedMinistries.map((m) => m.id)}
          user={user}
          onClose={() => setAddMemberModalOpen(false)}
          onSaved={(savedMinistryId, savedName) => {
            const group = effectiveMinistries.find((m) => m.id === savedMinistryId);
            setMemberToast(
              `Added ${savedName} to ${group ? group.name : 'fellowship'}.`
            );
            window.setTimeout(() => setMemberToast(''), 4000);
          }}
        />
      )}
    </div>
  );
}
