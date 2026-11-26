import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ShieldAlert, UserPlus } from 'lucide-react';
import { ProfileRenderer } from '../components/profile/ProfileRenderer';
import { isSafeExternalUrl } from '../lib/constants';
import { getProfileByUsernameOrAlias, recordLinkClick, recordProfileView } from '../lib/voidService';
import { PublicProfile } from '../types/void';

function setMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function PublicProfilePage({ domainUsername }: { domainUsername?: string }) {
  const { username: paramUsername } = useParams<{ username: string }>();
  const username = domainUsername || paramUsername || '';
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getProfileByUsernameOrAlias(username)
      .then((found) => {
        if (!active) return;
        setProfile(found);
        setLoading(false);
        if (found && !found.isSuspended) {
          recordProfileView(found.uid);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [username]);

  // Apply custom profile SEO metadata
  useEffect(() => {
    if (!profile) return;
    const prevTitle = document.title;
    const customTitle = profile.metadata?.customTitle?.trim();
    const title = customTitle || `${profile.displayName || profile.username} (@${profile.username}) — VOID.LOL`;
    const desc =
      profile.metadata?.metaDescription?.trim() ||
      profile.bio?.trim() ||
      `Explore ${profile.displayName || profile.username}'s digital identity on VOID.LOL.`;

    document.title = title;
    setMetaTag('name', 'description', desc);
    setMetaTag('property', 'og:title', title);
    setMetaTag('property', 'og:description', desc);
    setMetaTag('name', 'robots', profile.allowIndexing === false ? 'noindex, nofollow' : 'index, follow');

    if (profile.metadata?.keywords?.trim()) {
      setMetaTag('name', 'keywords', profile.metadata.keywords.trim());
    }
    const ogImage = profile.metadata?.ogImageUrl?.trim() || profile.bannerUrl || profile.avatarUrl;
    if (ogImage && isSafeExternalUrl(ogImage)) {
      setMetaTag('property', 'og:image', ogImage);
    }

    return () => {
      document.title = prevTitle;
    };
  }, [profile]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#08080B] flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl bg-[#141419] border border-[#26262E] p-8 animate-pulse space-y-4">
          <div className="w-20 h-20 rounded-full bg-[#1B1B22] mx-auto" />
          <div className="h-5 bg-[#1B1B22] rounded w-1/2 mx-auto" />
          <div className="h-3 bg-[#1B1B22] rounded w-3/4 mx-auto" />
          <div className="h-11 bg-[#1B1B22] rounded-xl" />
          <div className="h-11 bg-[#1B1B22] rounded-xl" />
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-[#08080B] text-[#F5F5F7] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-[#141419] border border-[#26262E] p-8 text-center">
          <div className="w-12 h-12 rounded-xl bg-[#1B1B22] border border-[#26262E] text-[#9B87F5] flex items-center justify-center mx-auto mb-4">
            <UserPlus className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-bold">void.lol/{username} is unclaimed</h1>
          <p className="mt-2 text-sm text-[#91919E]">
            This handle is not currently attached to an active profile. Claim it to start building your page.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              to={`/register?username=${encodeURIComponent(username)}`}
              className="px-5 py-2.5 rounded-xl bg-[#9B87F5] text-[#08080B] text-sm font-semibold hover:bg-[#AA99F8] transition-colors"
            >
              Claim /{username}
            </Link>
            <Link
              to="/"
              className="px-5 py-2.5 rounded-xl bg-[#1B1B22] border border-[#26262E] text-sm font-medium hover:bg-[#23232D] transition-colors"
            >
              Return Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (profile.isSuspended) {
    return (
      <div className="min-h-screen bg-[#08080B] text-[#F5F5F7] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-[#141419] border border-[#26262E] p-8 text-center">
          <div className="w-12 h-12 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold">Profile Restricted</h1>
          <p className="mt-2 text-sm text-[#91919E]">
            This VOID.LOL profile is currently suspended for violating community guidelines.
          </p>
          <div className="mt-6 flex gap-3 justify-center">
            <Link
              to={`/report?target=${encodeURIComponent(profile.username)}&type=appeal`}
              className="px-4 py-2 rounded-xl bg-[#1B1B22] border border-[#26262E] text-sm font-medium hover:bg-[#23232D]"
            >
              Submit Appeal
            </Link>
            <Link
              to="/"
              className="px-4 py-2 rounded-xl bg-[#9B87F5] text-[#08080B] text-sm font-semibold"
            >
              Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ProfileRenderer
      profile={profile}
      onLinkClick={(linkId) => recordLinkClick(profile.uid, linkId)}
    />
  );
}
