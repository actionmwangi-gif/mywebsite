import mensFellowshipImg from '../assets/images/mens_fellowship_1798377291322.jpg';
import missionsOutreachImg from '../assets/images/missions_outreach_1798377291499.jpg';
import revivalPrayerImg from '../assets/images/revival_prayer_cover_1797340044525.jpg';
import sundaySchoolImg from '../assets/images/sunday_school_clean_1798377307513.jpg';
import sundaySermonImg from '../assets/images/sunday_sermon_cover_1797340042773.jpg';
import womensFellowshipImg from '../assets/images/womens_fellowship_1798377290492.jpg';
import worshipChoirImg from '../assets/images/worship_choir_cover_1797340044453.jpg';
import youthFellowshipImg from '../assets/images/youth_fellowship_cover_1797340043647.jpg';
import type { MinistryItem, VideoCategory } from '../types/media';

export interface FellowshipFocusItem {
  title: string;
  description: string;
}

export interface FellowshipProfile {
  tagline: string;
  imageUrl: string;
  imageAlt: string;
  heroGradient: string;
  accentText: string;
  accentSoftBg: string;
  accentBorder: string;
  accentButton: string;
  scriptureQuote: string;
  scriptureRef: string;
  aboutParagraphs: string[];
  whoCanJoin: string;
  focusAreas: FellowshipFocusItem[];
  howToJoinSteps: string[];
  relatedVideoCategories: VideoCategory[];
  eventKeywords: string[];
}

const DEFAULT_FALLBACK_PROFILE: FellowshipProfile = {
  tagline: 'Growing together in Christ through prayer, Scripture, and fellowship.',
  imageUrl: sundaySermonImg,
  imageAlt: 'Congregation fellowship and teaching at FGCK Shiloh Nakuru',
  heroGradient: 'from-[#0B1F44] via-[#1D4ED8] to-[#0EA5E9]',
  accentText: 'text-blue-800',
  accentSoftBg: 'bg-sky-50',
  accentBorder: 'border-sky-200',
  accentButton: 'bg-blue-700 hover:bg-blue-800 text-white',
  scriptureQuote:
    'Behold, how good and how pleasant it is for brothers to live together in unity!',
  scriptureRef: 'Psalm 133:1 (WEB)',
  aboutParagraphs: [
    'Every fellowship at FGCK Shiloh Nakuru exists to build authentic Christian community, nurture spiritual maturity, and encourage every believer to walk closely with the Lord Jesus Christ.',
    'Whether you are new to Shiloh or have been part of the church family for years, you are warmly welcome to join a gathering, ask questions, and discover how your gifts can bless others.',
  ],
  whoCanJoin: 'Open to all members, visitors, and families of FGCK Shiloh Nakuru.',
  focusAreas: [
    {
      title: 'Word & Prayer',
      description: 'Practical Bible teaching and earnest group prayer tailored to everyday life.',
    },
    {
      title: 'Authentic Community',
      description: 'Encouraging friendships that celebrate milestones and stand together in trials.',
    },
    {
      title: 'Service & Outreach',
      description: 'Hands-on opportunities to serve the sanctuary and our Nakuru neighborhood.',
    },
  ],
  howToJoinSteps: [
    'Visit us during the next fellowship gathering time listed on this page.',
    'Introduce yourself to the fellowship coordinator or usher at the sanctuary.',
    'Stay connected through our weekly announcements and Prayer Wall.',
  ],
  relatedVideoCategories: ['Sunday Service', 'Bible Study', 'Testimonies'],
  eventKeywords: ['fellowship', 'ministry', 'prayer'],
};

const FELLOWSHIP_PROFILES: Record<string, FellowshipProfile> = {
  'praise-worship': {
    tagline: 'Lifting up the name of Jesus through Spirit-led music, choir, and sound.',
    imageUrl: worshipChoirImg,
    imageAlt: 'Praise and Worship team leading the congregation at FGCK Shiloh Nakuru',
    heroGradient: 'from-[#1E1B4B] via-[#4338CA] to-[#0284C7]',
    accentText: 'text-indigo-800',
    accentSoftBg: 'bg-indigo-50',
    accentBorder: 'border-indigo-200',
    accentButton: 'bg-indigo-700 hover:bg-indigo-800 text-white',
    scriptureQuote:
      'Let the word of Christ dwell in you richly; in all wisdom teaching and admonishing one another with psalms, hymns, and spiritual songs.',
    scriptureRef: 'Colossians 3:16 (WEB)',
    aboutParagraphs: [
      'The Praise & Worship Team serves at the heart of every Sunday worship service, Wednesday midweek fellowship, and Friday revival evening at FGCK Shiloh Nakuru. Our desire is not performance, but sincere worship that draws every heart toward God’s presence.',
      'From vocalists and choir members to instrumentalists and sound technicians, the team rehearses faithfully together—balancing musical excellence with humility, prayer, and personal devotion.',
    ],
    whoCanJoin: 'Singers, choir members, musicians, and audio/media volunteers with a heart to serve.',
    focusAreas: [
      {
        title: 'Sunday & Revival Worship',
        description: 'Preparing songs and leading congregational praise in both morning services and evening revivals.',
      },
      {
        title: 'Choir & Vocal Training',
        description: 'Building harmony, vocal confidence, and worship leadership through weekly Saturday practice.',
      },
      {
        title: 'Instrumental & Sound Ministry',
        description: 'Supporting live worship on keyboards, guitars, drums, and sanctuary audio.',
      },
      {
        title: 'Worshippers’ Devotion',
        description: 'Cultivating lives of prayer, unity, and character off the stage.',
      },
    ],
    howToJoinSteps: [
      'Attend our Saturday afternoon rehearsal in the Main Sanctuary to meet the Worship Department.',
      'Share whether you would like to serve in vocals, choir, instruments, or sound/media.',
      'Complete a short warm-up session and join our weekly worship devotion cycle.',
    ],
    relatedVideoCategories: ['Praise & Worship', 'Sunday Service', 'Crusade & Revival'],
    eventKeywords: ['worship', 'praise', 'choir', 'music', 'rehearsal'],
  },

  'youth-young-adults': {
    tagline: 'Empowering a generation rooted in truth, purpose, and bold faith.',
    imageUrl: youthFellowshipImg,
    imageAlt: 'Youth and young adults gathered in fellowship at FGCK Shiloh Nakuru',
    heroGradient: 'from-[#0C4A6E] via-[#0284C7] to-[#2563EB]',
    accentText: 'text-sky-800',
    accentSoftBg: 'bg-sky-50',
    accentBorder: 'border-sky-200',
    accentButton: 'bg-sky-700 hover:bg-sky-800 text-white',
    scriptureQuote:
      'Let no man despise your youth; but be an example to those who believe, in word, in your way of life, in love, in spirit, in faith, and in purity.',
    scriptureRef: '1 Timothy 4:12 (WEB)',
    aboutParagraphs: [
      'Youth & Young Adults at FGCK Shiloh Nakuru brings together high school students, college and university comrades, and young professionals for lively worship, honest conversations, and practical discipleship.',
      'In a fast-changing world, this fellowship offers a grounded community where young people discover their God-given identity, receive mentorship, form lasting friendships, and step up as leaders in the church and marketplace.',
    ],
    whoCanJoin: 'Teens, campus students, and young adults across Nakuru and visiting towns.',
    focusAreas: [
      {
        title: 'Interactive Bible Study',
        description: 'Honest, Scripture-grounded discussions on purpose, relationships, faith, and career.',
      },
      {
        title: 'Campus & High School Outreach',
        description: 'Encouraging students across Nakuru schools and colleges through visits and mentorship.',
      },
      {
        title: 'Leadership & Creative Arts',
        description: 'Growing young leaders in worship, media, drama, public speaking, and service.',
      },
      {
        title: 'Fellowship Hangouts & Retreats',
        description: 'Building joyful, Christ-centered friendships through outdoor days and youth camps.',
      },
    ],
    howToJoinSteps: [
      'Come to the Youth Hall on Friday at 5:30 PM—bring a friend along!',
      'Connect with the Youth Leadership team right after the session to join a small group.',
      'Follow the Events Board for upcoming youth rallies, hikes, and revival nights.',
    ],
    relatedVideoCategories: ['Youth Fellowship', 'Bible Study', 'Praise & Worship'],
    eventKeywords: ['youth', 'young', 'campus', 'teen', 'student'],
  },

  'womens-ministry': {
    tagline: 'Sisters standing strong in prayer, wisdom, family grace, and love.',
    imageUrl: womensFellowshipImg,
    imageAlt: 'Women’s Fellowship circle praying and studying the Bible at FGCK Shiloh Nakuru',
    heroGradient: 'from-[#4C1D95] via-[#7E22CE] to-[#BE185D]',
    accentText: 'text-purple-800',
    accentSoftBg: 'bg-purple-50',
    accentBorder: 'border-purple-200',
    accentButton: 'bg-purple-700 hover:bg-purple-800 text-white',
    scriptureQuote:
      'She opens her mouth with wisdom. Kind instruction is on her tongue.',
    scriptureRef: 'Proverbs 31:26 (WEB)',
    aboutParagraphs: [
      'The Women’s Fellowship unites mothers, daughters, professionals, and elders in Christ around fervent intercession, mutual encouragement, and the study of God’s Word.',
      'Whether supporting a family through a joyful milestone, visiting a sister in need, or praying together over our homes and Nakuru community, this fellowship embodies the warmth and strength of Christian sisterhood.',
    ],
    whoCanJoin: 'All women of every age and season of life at Shiloh Sanctuary.',
    focusAreas: [
      {
        title: 'Prayer & Intercession',
        description: 'Standing in the gap for families, marriages, children, pastors, and our nation.',
      },
      {
        title: 'Bible Study & Mentorship',
        description: 'Older and younger women walking side by side in Scripture and practical wisdom.',
      },
      {
        title: 'Hospitality & Family Care',
        description: 'Welcoming guests warmly and celebrating newborns, weddings, and family milestones.',
      },
      {
        title: 'Compassionate Support',
        description: 'Checking in on widows, the sick, and households facing difficult seasons.',
      },
    ],
    howToJoinSteps: [
      'Join us on the 1st and 3rd Saturday of the month at 10:00 AM in the Fellowship Room.',
      'Meet any member of the Women’s Committee after Sunday service for upcoming schedules.',
      'Share prayer requests with the group or privately via the church Prayer Wall.',
    ],
    relatedVideoCategories: ['Bible Study', 'Testimonies', 'Sunday Service'],
    eventKeywords: ['women', 'ladies', 'mothers', 'sister', 'family'],
  },

  'mens-fellowship': {
    tagline: 'Raising men of integrity, faithful leadership, and humble service.',
    imageUrl: mensFellowshipImg,
    imageAlt: 'Men’s Fellowship Bible study gathering at FGCK Shiloh Nakuru',
    heroGradient: 'from-[#0F172A] via-[#1E3A8A] to-[#0F766E]',
    accentText: 'text-slate-800',
    accentSoftBg: 'bg-slate-100',
    accentBorder: 'border-slate-300',
    accentButton: 'bg-[#0B1F44] hover:bg-[#12377A] text-white',
    scriptureQuote:
      'Watch! Stand firm in the faith! Be courageous! Be strong! Let all that you do be done in love.',
    scriptureRef: '1 Corinthians 16:13–14 (WEB)',
    aboutParagraphs: [
      'The Men’s Fellowship encourages fathers, husbands, brothers, and young men to lead their homes, workplaces, and church with godly integrity, courage, and steady love.',
      'Over open Bibles and warm morning tea, men gather to sharpen one another honestly, pray through real-life pressures, practice good stewardship, and take the lead in serving the congregation and wider community.',
    ],
    whoCanJoin: 'All men of FGCK Shiloh Nakuru and visiting brothers.',
    focusAreas: [
      {
        title: 'Discipleship & Accountability',
        description: 'Candid conversations centered on character, prayer, and faithfulness in daily life.',
      },
      {
        title: 'Family & Marriage Leadership',
        description: 'Equipping husbands and fathers to love, protect, and mentor their households well.',
      },
      {
        title: 'Stewardship & Work',
        description: 'Biblical wisdom for honest enterprise, generosity, and purposeful work.',
      },
      {
        title: 'Sanctuary & Community Service',
        description: 'Pitching in practically for church projects, hosting, and neighborhood care.',
      },
    ],
    howToJoinSteps: [
      'Join our monthly Saturday gathering in the Main Sanctuary—check the Events Board for the next date.',
      'Speak with the Men’s Committee leaders after either Sunday service.',
      'Invite a brother, neighbor, or coworker to experience honest Christian fellowship.',
    ],
    relatedVideoCategories: ['Sunday Service', 'Bible Study', 'Crusade & Revival'],
    eventKeywords: ['men', 'fathers', 'brothers', 'stewardship'],
  },

  'sunday-school': {
    tagline: 'Planting seeds of joy, faith, and Scripture in every young heart.',
    imageUrl: sundaySchoolImg,
    imageAlt: 'Children smiling and clapping with their teacher in FGCK Shiloh Nakuru Sunday School',
    heroGradient: 'from-[#0369A1] via-[#0D9488] to-[#D97706]',
    accentText: 'text-teal-800',
    accentSoftBg: 'bg-teal-50',
    accentBorder: 'border-teal-200',
    accentButton: 'bg-teal-700 hover:bg-teal-800 text-white',
    scriptureQuote:
      'Train up a child in the way he should go, and when he is old he will not depart from it.',
    scriptureRef: 'Proverbs 22:6 (WEB)',
    aboutParagraphs: [
      'Children are a treasured part of FGCK Shiloh Nakuru. Every Sunday during the main worship service, our dedicated Sunday School teachers welcome children into a bright, safe, and joy-filled environment designed just for them.',
      'Through engaging Bible stories, memory verses, joyful songs, crafts, and simple prayer, children learn that God knows them personally, loves them deeply, and has a wonderful purpose for their lives.',
    ],
    whoCanJoin: 'Children and parents are warmly welcome every Sunday morning; volunteers with a heart for kids may apply.',
    focusAreas: [
      {
        title: 'Age-Appropriate Bible Lessons',
        description: 'Clear, engaging stories from the Old and New Testaments children remember all week.',
      },
      {
        title: 'Songs & Memory Verses',
        description: 'Joyful worship and Scripture memorization that builds lasting foundations of faith.',
      },
      {
        title: 'Safe, Welcoming Care',
        description: 'Attentive teachers committed to kindness, respect, and secure check-in for families.',
      },
      {
        title: 'Holiday Bible Clubs',
        description: 'Special school-holiday programs packed with games, drama, and Scripture discovery.',
      },
    ],
    howToJoinSteps: [
      'Bring your children to the Children’s Wing right as the Sunday Main Service begins.',
      'Check in briefly with the Sunday School teachers so we can welcome them by name.',
      'Interested in teaching or assisting? Speak with our Sunday School coordinator after service.',
    ],
    relatedVideoCategories: ['Sunday Service', 'Praise & Worship', 'Testimonies'],
    eventKeywords: ['children', 'sunday school', 'kids', 'family', 'vbs'],
  },

  'missions-outreach': {
    tagline: 'Carrying the compassion and hope of Christ across Nakuru and beyond.',
    imageUrl: missionsOutreachImg,
    imageAlt: 'FGCK Shiloh Nakuru volunteers sharing care baskets with neighbors in the Rift Valley',
    heroGradient: 'from-[#065F46] via-[#047857] to-[#0284C7]',
    accentText: 'text-emerald-800',
    accentSoftBg: 'bg-emerald-50',
    accentBorder: 'border-emerald-200',
    accentButton: 'bg-emerald-700 hover:bg-emerald-800 text-white',
    scriptureQuote:
      'Go therefore and make disciples of all nations... teaching them to observe all things that I commanded you.',
    scriptureRef: 'Matthew 28:19–20 (WEB)',
    aboutParagraphs: [
      'Missions & Care Outreach puts the Gospel into action outside the sanctuary walls. Every month, our volunteers step into estates, hospitals, homes, and nearby communities across Nakuru County with prayer, encouragement, and practical help.',
      'Whether sharing food baskets with families facing hardship, visiting patients in hospital wards, or joining open-air evangelism and home fellowships, this ministry reflects the generous heart of Jesus for every neighbor.',
    ],
    whoCanJoin: 'Anyone ready to pray, visit, give, or serve neighbors with kindness and humility.',
    focusAreas: [
      {
        title: 'Evangelism & Crusade Outreach',
        description: 'Sharing the good news of Jesus Christ clearly and warmly across Nakuru.',
      },
      {
        title: 'Hospital & Home Visits',
        description: 'Bringing prayer, presence, and encouragement to the sick, elderly, and bereaved.',
      },
      {
        title: 'Benevolence & Care Baskets',
        description: 'Partnering with generous givers to support households with essential food and supplies.',
      },
      {
        title: 'Neighborhood Fellowships',
        description: 'Strengthening small home cell fellowships that pray and care locally.',
      },
    ],
    howToJoinSteps: [
      'Join our bi-weekly Saturday outreach team gathering announced during Sunday service.',
      'Let the Outreach Team know if you prefer visiting, prayer support, logistics, or giving.',
      'Support ongoing outreach and benevolence gifts directly through the church Give page.',
    ],
    relatedVideoCategories: ['Crusade & Revival', 'Testimonies', 'Sunday Service'],
    eventKeywords: ['mission', 'outreach', 'crusade', 'visit', 'evangelism', 'benevolence'],
  },
};

export function getFellowshipProfile(ministry: MinistryItem): FellowshipProfile {
  const customPhoto = ministry.photoUrl?.trim();
  const withCustomPhoto = (base: FellowshipProfile): FellowshipProfile =>
    customPhoto
      ? {
          ...base,
          imageUrl: customPhoto,
          imageAlt: `${ministry.name} at FGCK Shiloh Nakuru`,
        }
      : base;

  const exact = FELLOWSHIP_PROFILES[ministry.id];
  if (exact) return withCustomPhoto(exact);

  const lowerName = ministry.name.toLowerCase();
  if (lowerName.includes('worship') || lowerName.includes('choir') || lowerName.includes('praise')) {
    return withCustomPhoto(FELLOWSHIP_PROFILES['praise-worship']);
  }
  if (lowerName.includes('youth') || lowerName.includes('young') || lowerName.includes('campus')) {
    return withCustomPhoto(FELLOWSHIP_PROFILES['youth-young-adults']);
  }
  if (lowerName.includes('women') || lowerName.includes('ladies') || lowerName.includes('mothers')) {
    return withCustomPhoto(FELLOWSHIP_PROFILES['womens-ministry']);
  }
  if (lowerName.includes('men') || lowerName.includes('fathers') || lowerName.includes('brothers')) {
    return withCustomPhoto(FELLOWSHIP_PROFILES['mens-fellowship']);
  }
  if (lowerName.includes('child') || lowerName.includes('sunday school') || lowerName.includes('kids')) {
    return withCustomPhoto(FELLOWSHIP_PROFILES['sunday-school']);
  }
  if (lowerName.includes('mission') || lowerName.includes('outreach') || lowerName.includes('evangel')) {
    return withCustomPhoto(FELLOWSHIP_PROFILES['missions-outreach']);
  }
  if (lowerName.includes('prayer') || lowerName.includes('interces') || lowerName.includes('revival')) {
    return withCustomPhoto({
      ...DEFAULT_FALLBACK_PROFILE,
      imageUrl: revivalPrayerImg,
      imageAlt: `${ministry.name} at FGCK Shiloh Nakuru`,
      heroGradient: 'from-[#0F172A] via-[#1E3A8A] to-[#0E7490]',
    });
  }

  return withCustomPhoto(DEFAULT_FALLBACK_PROFILE);
}
