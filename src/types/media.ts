export const VIDEO_CATEGORIES = [
  'Sunday Service',
  'Praise & Worship',
  'Youth Fellowship',
  'Bible Study',
  'Crusade & Revival',
  'Testimonies',
] as const;

export type VideoCategory = (typeof VIDEO_CATEGORIES)[number];

export type VideoSourceType = 'youtube' | 'vimeo' | 'direct' | 'uploaded';
export type VisibilityStatus = 'published' | 'draft';

export const ANNOUNCEMENT_TYPES = [
  'Upcoming Event',
  'Announcement',
  'Service Schedule',
  'Ministry Update',
] as const;

export type AnnouncementType = (typeof ANNOUNCEMENT_TYPES)[number];

/**
 * Synchronized verbatim with firebase-blueprint.json boundaries
 */
export const FIELD_LIMITS = {
  TITLE_MIN: 2,
  TITLE_MAX: 140,
  DESCRIPTION_MAX: 2000,
  SPEAKER_MIN: 2,
  SPEAKER_MAX: 100,
  SERIES_MAX: 100,
  URL_MIN: 5,
  URL_MAX: 500,
  DURATION_MAX: 20,
  DATE_MAX: 40,
  TIME_MAX: 40,
  LOCATION_MAX: 160,
  COMMENT_MAX: 600,
  AUTHOR_NAME_MAX: 100,
  COMMENT_AUTHOR_NAME_MAX: 80,
} as const;

export interface VideoRecord {
  id: string;
  title: string;
  description: string;
  speaker: string;
  category: VideoCategory;
  series: string;
  sourceType: VideoSourceType;
  videoUrl: string;
  thumbnailUrl: string;
  duration: string;
  serviceDate: string;
  visibility: VisibilityStatus;
  featured: boolean;
  amenCount: number;
  authorUid: string;
  authorName: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface VideoCommentRecord {
  id: string;
  text: string;
  authorUid: string;
  authorName: string;
  authorPhoto: string;
  createdAtMs: number;
}

export interface AnnouncementRecord {
  id: string;
  title: string;
  body: string;
  type: AnnouncementType;
  eventDate: string;
  eventTime: string;
  location: string;
  photoUrl?: string;
  pinned: boolean;
  visibility: VisibilityStatus;
  rsvpCount: number;
  authorUid: string;
  authorName: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SiteConfig {
  heroKicker: string;
  heroTitle: string;
  heroSubtitle: string;
  sundaySummary: string;
  midweekSummary: string;
  aboutTitle: string;
  aboutBody1: string;
  aboutBody2: string;
  heroPhotoUrl?: string;
  logoUrl?: string;
}

export interface ServiceScheduleItem {
  id: string;
  day: string;
  time: string;
  focus: string;
  sortOrder: number;
  active: boolean;
}

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  heroKicker: 'Full Gospel Churches of Kenya · Shiloh Nakuru',
  heroTitle: 'Sermons, Praise & Fellowship from Shiloh Sanctuary',
  heroSubtitle:
    'Watch weekly Sunday messages, uplifting praise and worship sessions, youth teachings, and stay connected with upcoming church gatherings across Nakuru.',
  sundaySummary: '09:00AM-10:15am & 10:45 AM',
  midweekSummary: 'Wednesdays 05:30 PM',
  aboutTitle: 'Full Gospel Churches of Kenya — Shiloh Sanctuary',
  aboutBody1:
    'Rooted in the Gospel of Jesus Christ, FGCK Shiloh Nakuru is a welcoming congregation committed to sound biblical teaching, fervent prayer, vibrant worship, and practical compassion across Nakuru County.',
  aboutBody2:
    'Through this digital sanctuary, we share full Sunday sermons, praise & worship recordings, youth teachings, and community announcements so members near and far can watch, reflect, and stay united throughout the week.',
  heroPhotoUrl: '',
  logoUrl: '',
};

export const DEFAULT_SERVICES: ServiceScheduleItem[] = [
  {
    id: 'sunday-first',
    day: 'Sunday First Service',
    time: '09:00AM-10:15am',
    focus: 'Morning Intercession, Praise & Word',
    sortOrder: 0,
    active: true,
  },
  {
    id: 'sunday-main',
    day: 'Sunday Main Worship',
    time: '10:45 AM – 01:00 PM',
    focus: 'Family Worship, Choir & Sermon',
    sortOrder: 1,
    active: true,
  },
  {
    id: 'wednesday-midweek',
    day: 'Wednesday Midweek',
    time: '6:00AM-07:00AM',
    focus: 'Bible Study & Midweek Prayer',
    sortOrder: 2,
    active: true,
  },
  {
    id: 'friday-revival',
    day: 'Friday Revival Evening',
    time: '6:00AM-07:00AM',
    focus: 'Worship, Youth Fellowship & Prayer',
    sortOrder: 3,
    active: true,
  },
];

export const GIVING_CATEGORIES = [
  'Tithe',
  'Offering',
  'Thanksgiving',
  'Building Fund',
  'Missions',
  'Youth Ministry',
  'Benevolence',
] as const;

export type GivingCategory = (typeof GIVING_CATEGORIES)[number];
export type MpesaMode = 'paybill' | 'till' | 'pochi';

export interface MpesaConfig {
  enabled: boolean;
  stkEnabled: boolean;
  mode: MpesaMode;
  businessNumber: string;
  accountFormat: string;
  treasuryNote: string;
  sectionKicker: string;
  sectionTitle: string;
  sectionSubtitle: string;
  purposes: string[];
  amountPresets: number[];
}

export const OFFICIAL_MPESA_PHONE = '0725480983';

export const DEFAULT_AMOUNT_PRESETS = [100, 200, 500, 1000, 2500, 5000];

export const DEFAULT_MPESA_CONFIG: MpesaConfig = {
  enabled: true,
  stkEnabled: true,
  mode: 'pochi',
  businessNumber: OFFICIAL_MPESA_PHONE,
  accountFormat: 'Giving purpose (e.g. Tithe, Offering)',
  treasuryNote:
    'All gifts are received exclusively through 0725480983 to support worship, outreach, and community care at FGCK Shiloh Nakuru.',
  sectionKicker: 'Lipa na M-Pesa',
  sectionTitle: "Support God's Work at Shiloh",
  sectionSubtitle:
    'Choose a giving purpose and amount below to send an M-Pesa prompt to your phone, copy the details in one tap, or share them with family.',
  purposes: [...GIVING_CATEGORIES],
  amountPresets: [...DEFAULT_AMOUNT_PRESETS],
};

export const PRAYER_CATEGORIES = [
  'Healing',
  'Family & Marriage',
  'Guidance',
  'Provision & Work',
  'Thanksgiving',
  'Spiritual Growth',
  'Community',
] as const;

export type PrayerCategory = (typeof PRAYER_CATEGORIES)[number];
export type PrayerVisibility = 'public' | 'private';
export type PrayerStatus = 'open' | 'answered';

export interface PrayerRequestRecord {
  id: string;
  title: string;
  message: string;
  category: PrayerCategory;
  requesterName: string;
  contactInfo: string;
  isAnonymous: boolean;
  visibility: PrayerVisibility;
  status: PrayerStatus;
  prayerCount: number;
  authorUid: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface MinistryItem {
  id: string;
  name: string;
  summary: string;
  leaderName: string;
  meetingTime: string;
  location: string;
  photoUrl?: string;
  sortOrder: number;
  active: boolean;
}

export const FELLOWSHIP_MEMBER_ROLES = [
  'Member',
  'Leader',
  'Assistant Leader',
  'Secretary',
  'Treasurer',
  'Coordinator',
] as const;

export type FellowshipMemberRole = (typeof FELLOWSHIP_MEMBER_ROLES)[number];

export const MEMBER_FIELD_LIMITS = {
  FULL_NAME_MIN: 2,
  FULL_NAME_MAX: 100,
  PHONE_MAX: 30,
  EMAIL_MAX: 120,
  NOTES_MAX: 500,
  JOINED_DATE_MAX: 20,
} as const;

export interface FellowshipMemberRecord {
  id: string;
  fullName: string;
  role: FellowshipMemberRole;
  phone: string;
  email: string;
  notes: string;
  joinedDate: string;
  ministryId: string;
  addedByUid: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export const DEFAULT_MINISTRIES: MinistryItem[] = [
  {
    id: 'praise-worship',
    name: 'Praise & Worship Team',
    summary:
      'Leading the congregation into vibrant worship each Sunday, midweek fellowship, and revival meeting through music and choir.',
    leaderName: 'Worship Department',
    meetingTime: 'Saturdays · 2:00 PM',
    location: 'Main Sanctuary',
    sortOrder: 0,
    active: true,
  },
  {
    id: 'youth-young-adults',
    name: 'Youth & Young Adults',
    summary:
      'A dynamic community equipping young people in Scripture, mentorship, campus outreach, leadership, and godly friendships.',
    leaderName: 'Youth Leadership',
    meetingTime: 'Fridays · 5:30 PM',
    location: 'Youth Hall',
    sortOrder: 1,
    active: true,
  },
  {
    id: 'womens-ministry',
    name: 'Women’s Fellowship',
    summary:
      'Encouraging sisters in Christ through fervent prayer, Bible study, family care, hospitality, and compassionate community support.',
    leaderName: 'Women’s Committee',
    meetingTime: '1st & 3rd Saturdays · 10:00 AM',
    location: 'Fellowship Room',
    sortOrder: 2,
    active: true,
  },
  {
    id: 'mens-fellowship',
    name: 'Men’s Fellowship',
    summary:
      'Building strong Christian men grounded in integrity, family leadership, accountability, stewardship, and service.',
    leaderName: 'Men’s Committee',
    meetingTime: 'Monthly · Saturdays',
    location: 'Main Sanctuary',
    sortOrder: 3,
    active: true,
  },
  {
    id: 'sunday-school',
    name: 'Children & Sunday School',
    summary:
      'Nurturing the next generation with joyful Bible stories, songs, memory verses, and safe age-appropriate teaching during worship.',
    leaderName: 'Sunday School Teachers',
    meetingTime: 'Sundays · During Main Service',
    location: 'Children’s Wing',
    sortOrder: 4,
    active: true,
  },
  {
    id: 'missions-outreach',
    name: 'Missions & Care Outreach',
    summary:
      'Extending Christ’s love beyond the sanctuary through hospital visits, benevolence support, evangelism, and neighborhood fellowships.',
    leaderName: 'Outreach Team',
    meetingTime: 'Bi-weekly · Saturdays',
    location: 'Nakuru & Surrounding Areas',
    sortOrder: 5,
    active: true,
  },
];


