import React, { useState, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import { CreativeInputBox, writeCreativeHandoff } from '@sdkwork/agents-pc-commons';
import { resolveCreativeCreationType } from '@sdkwork/agents-pc-core/sdk/creationTypes';
import { ImageDetailModal } from './components/ImageDetailModal';
import { VideoDetailModal } from './components/VideoDetailModal';
import { ActivityDetailView } from './components/ActivityDetailView';
import { DiscoverTab } from './components/tabs/DiscoverTab';
import { SkillsTab } from './components/tabs/SkillsTab';
import { ShortVideosTab } from './components/tabs/ShortVideosTab';
import { ActivitiesTab } from './components/tabs/ActivitiesTab';
import { InspirationFeatureCards } from './components/InspirationFeatureCards';
import { InspirationTabs } from './components/InspirationTabs';
import { InspirationService } from './services/InspirationService';
import {
  inspirationCreationTypeLabel,
  translateInspirationText as t,
} from './i18n';
import type {
  Activity,
  ActivityWork,
  DiscoverData,
  ShortVideo,
  SkillCategory,
} from './types';

export const InspirationView = () => {
  const [activeTab, setActiveTab] = useState<string>('discover');
  const [inputBoxMode, setInputBoxMode] = useState<string>('agent');
  const creationType = resolveCreativeCreationType(inputBoxMode);
  const heroTypeLabel = inspirationCreationTypeLabel(creationType.id) ?? creationType.label;

  const [discoverData, setDiscoverData] = useState<DiscoverData | null>(null);
  const [filteredVideos, setFilteredVideos] = useState<ShortVideo[]>([]);
  const [filteredSkills, setFilteredSkills] = useState<SkillCategory[]>([]);
  const [filteredActivities, setFilteredActivities] = useState<Activity[]>([]);

  useEffect(() => {
    // Initial data load
    InspirationService.getDiscoverData()
      .then(setDiscoverData)
      .catch(() => setDiscoverData(null));
  }, []);

  const [searchQuery, setSearchQuery] = useState<string>('');
  // Tracks the last search query already fetched per tab, so switching back to
  // a previously loaded tab does not refetch it (lazy, on-demand loading).
  const [loadedTabQuery, setLoadedTabQuery] = useState<Record<string, string>>({});

  // Load each tab's data on demand: only the currently active tab is fetched,
  // and only when it has not been loaded for the current search query yet.
  // Avoids fetching every stream type on page mount regardless of the active
  // tab, cutting request count while preserving per-tab search.
  useEffect(() => {
    if (activeTab === 'discover') return; // discover is loaded once on mount
    if (loadedTabQuery[activeTab] === searchQuery) return; // already loaded
    if (activeTab === 'skills') {
      InspirationService.getSkills(searchQuery).then(setFilteredSkills);
    } else if (activeTab === 'shorts') {
      InspirationService.getShortVideos(searchQuery).then(setFilteredVideos);
    } else if (activeTab === 'activities') {
      InspirationService.getActivities(searchQuery).then(setFilteredActivities);
    }
    setLoadedTabQuery((prev) => ({ ...prev, [activeTab]: searchQuery }));
  }, [activeTab, searchQuery, loadedTabQuery]);

  const handleInputSubmit = (value: string, mode: string, settings?: unknown) => {
    // Ratio / duration / reference images used to be dropped here, so the
    // creative page always fell back to the default model and parameters.
    writeCreativeHandoff({ prompt: value, mode, settings });
    window.dispatchEvent(new CustomEvent('switch-tab', { detail: { tab: 'creative' } }));
  };
  const [selectedImage, setSelectedImage] = useState<any>(null);
  const [selectedVideo, setSelectedVideo] = useState<ShortVideo | ActivityWork | null>(null);
  const [activeActivity, setActiveActivity] = useState<Activity | null>(null);

  // If a specific activity detail page is active, show the details instead
  if (activeActivity) {
    return (
      <div className="flex-1 w-full h-full bg-[var(--ag-color-background,#F4F7FC)] overflow-y-auto overflow-x-hidden text-[var(--ag-color-text-primary,#0A1B3D)] relative">
        <ActivityDetailView
          activity={activeActivity}
          onClose={() => setActiveActivity(null)}
          onPlayVideo={(work) => setSelectedVideo(work)}
        />

        <VideoDetailModal
          isOpen={!!selectedVideo}
          onClose={() => setSelectedVideo(null)}
          video={selectedVideo}
        />
      </div>
    );
  }

  return (
    <div className="flex-1 w-full h-full bg-[var(--ag-color-background,#F4F7FC)] overflow-y-auto overflow-x-hidden text-[var(--ag-color-text-primary,#0A1B3D)] relative">
      <div className="w-full py-16 flex flex-col items-center">
        {/* Top Centered Section */}
        <div className="w-full max-w-[1200px] px-8 flex flex-col items-center">
          <h1 className="text-2xl font-medium mb-12 flex items-center gap-2">
            {t('agents.inspiration.view.heroPrefix')} <span className="text-[var(--ag-color-primary,#165DFF)] flex items-center cursor-pointer hover:text-[var(--ag-color-primary-hover,#4080FF)] transition-colors">{heroTypeLabel} <ChevronDown size={18} className="ml-0.5" /></span> {t('agents.inspiration.view.heroSuffix')}
          </h1>

          {/* Input Box */}
          <CreativeInputBox
            key={inputBoxMode}
            initialMode={inputBoxMode}
            onSubmit={handleInputSubmit}
            className="w-full mb-8"
          />

          {/* Feature Cards */}
          <InspirationFeatureCards
            inputBoxMode={inputBoxMode}
            setInputBoxMode={setInputBoxMode}
          />
        </div>

        {/* Gallery Section - Full Width */}
        <div className="w-full px-4 md:px-8 lg:px-12 xl:px-16">
          <InspirationTabs
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
          />

          {/* Tab Views */}

          {/* 1. DISCOVER TAB VIEW */}
          {activeTab === 'discover' && discoverData && (
            <DiscoverTab
              discoverData={discoverData}
              onSelectImage={setSelectedImage}
            />
          )}

          {/* 2. SKILL TAB VIEW */}
          {activeTab === 'skills' && (
            <SkillsTab
              filteredSkills={filteredSkills}
            />
          )}

          {/* 3. SHORT VIDEO TAB VIEW */}
          {activeTab === 'shorts' && (
            <ShortVideosTab
              filteredVideos={filteredVideos}
              onPlayVideo={setSelectedVideo}
            />
          )}

          {/* 4. ACTIVITY TAB VIEW */}
          {activeTab === 'activities' && (
            <ActivitiesTab
              filteredActivities={filteredActivities}
              onSelectActivity={setActiveActivity}
            />
          )}

        </div>
        </div>

      {/* Media Detail Modals */}
      <ImageDetailModal
        isOpen={!!selectedImage}
        onClose={() => setSelectedImage(null)}
        image={selectedImage}
      />

      <VideoDetailModal
        isOpen={!!selectedVideo}
        onClose={() => setSelectedVideo(null)}
        video={selectedVideo}
      />
    </div>
  );
};
