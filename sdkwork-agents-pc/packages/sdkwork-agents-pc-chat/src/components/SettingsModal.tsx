import React, { useState } from 'react';
import { X, Settings2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useModelSettings, ModelSettings } from '../hooks/useModelSettings';
import { WIRE_PROTOCOL_OPTIONS, type WireProtocolId } from '../hooks/useWireProtocol';

interface SettingsModalProps {
  onClose: () => void;
  /** Playground-wide LLM wire protocol owned by ChatView (persisted there). */
  wireProtocol?: WireProtocolId;
  onWireProtocolChange?: (protocol: WireProtocolId) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  onClose,
  wireProtocol,
  onWireProtocolChange,
}) => {
  const { t } = useTranslation('settings');

  const [activeTab, setActiveTab] = useState('Google');
  const { settings, setSettings } = useModelSettings(activeTab);

  /**
   * Appearance and language are platform settings, not playground options:
   * the workbench opens the platform settings center instead of rendering a
   * second theme/language control (`APP_IDENTITY_SETTINGS_COMPOSITION_SPEC.md`
   * section 3).
   */
  const openAppSettings = () => {
    onClose();
    window.dispatchEvent(new CustomEvent('sdkwork-agents-open-settings'));
  };

  const updateSetting = <K extends keyof ModelSettings>(key: K, value: ModelSettings[K]) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  const vendors = ['Google', 'OpenAI', 'Anthropic'];

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center">
      <div className="bg-white dark:bg-[#26262A] rounded-2xl w-full max-w-3xl h-[650px] overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 flex justify-between items-center bg-gray-50 dark:bg-[#202024]">
          <h2 className="font-semibold text-lg text-gray-900 dark:text-white">{t('title')}</h2>
          <button onClick={onClose} className="text-gray-400 dark:text-gray-500 hover:text-gray-900 dark:hover:text-white p-1 rounded-md hover:bg-gray-200 dark:hover:bg-white/10 transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="flex flex-1 overflow-hidden">
          <div className="w-48 bg-gray-50 dark:bg-[#202024] p-4 flex flex-col gap-1">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 px-2 dark:text-[#B4B7BE]">{t('providers')}</p>
            {vendors.map(v => (
              <button
                key={v}
                onClick={() => setActiveTab(v)}
                className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${
                  activeTab === v
                  ? 'bg-[#165DFF] text-white font-medium'
                    : 'text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-[#26262A]'
                }`}
              >
                {v}
              </button>
            ))}

            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mt-4 mb-2 px-2 dark:text-[#B4B7BE]">{t('general')}</p>
            <button
                onClick={() => setActiveTab('General')}
                className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${
                  activeTab === 'General'
                  ? 'bg-[#165DFF] text-white font-medium'
                    : 'text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-[#26262A]'
                }`}
              >
                {t('appearance')}
              </button>
          </div>

          <div className="flex-1 p-6 overflow-y-auto">
            {activeTab !== 'General' ? (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-medium text-gray-900 dark:text-white mb-1">{activeTab} {t('configuration')}</h3>
                  <p className="text-sm text-gray-500 dark:text-[#B4B7BE]">{t('apiKeysDescription')}</p>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">{t('apiKeyLabel')}</label>
                    <input
                      type="password"
                      value={settings.apiKey}
                      onChange={(e) => updateSetting('apiKey', e.target.value)}
                      placeholder={`sk-...`}
                      className="w-full bg-white dark:bg-[#26262A] rounded-lg px-4 py-2.5 text-sm text-gray-900 dark:text-white focus:ring-1 focus:ring-[#165DFF] dark:focus:ring-[#4080FF] outline-none placeholder-gray-400 dark:placeholder-gray-500 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">{t('baseUrlLabel')}</label>
                    <input
                      type="text"
                      value={settings.baseUrl}
                      onChange={(e) => updateSetting('baseUrl', e.target.value)}
                      placeholder={t('baseUrlDefault')}
                      className="w-full bg-white dark:bg-[#26262A] rounded-lg px-4 py-2.5 text-sm text-gray-900 dark:text-white focus:ring-1 focus:ring-[#165DFF] dark:focus:ring-[#4080FF] outline-none placeholder-gray-400 dark:placeholder-gray-500 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="flex justify-between text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                      <span>{t('temperatureLabel')}</span>
                      <span>{settings.temperature}</span>
                    </label>
                    <input
                      type="range"
                      min="0" max="2" step="0.1"
                      value={settings.temperature}
                      onChange={(e) => updateSetting('temperature', parseFloat(e.target.value))}
                      className="w-full accent-[#165DFF]"
                    />
                  </div>
                  </div>
                  </div>
            ) : (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-medium text-gray-900 dark:text-white mb-4">{t('appearance')}</h3>
                </div>
                <button
                  type="button"
                  onClick={openAppSettings}
                  className="flex w-full items-center gap-3 rounded-xl bg-[#EAF1FB] px-4 py-3 text-left transition-colors hover:bg-[#DCE8F9] dark:bg-[#202024]"
                >
                  <Settings2 className="text-[#5B6B88] dark:text-[#B4B7BE]" size={18} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-[#0A1B3D] dark:text-[#F2F3F5]">{t('appearance')}</span>
                    <span className="block text-xs text-[#5B6B88] dark:text-[#B4B7BE]">
                      {t('appearanceManagedInSettings')}
                    </span>
                  </span>
                  <span aria-hidden className="text-[#5B6B88] dark:text-[#B4B7BE]">›</span>
                </button>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('wireProtocolLabel')}</label>
                  <p className="text-xs text-gray-500 mb-3 dark:text-[#B4B7BE]">{t('wireProtocolDescription')}</p>
                  <div className="grid grid-cols-2 gap-3">
                    {WIRE_PROTOCOL_OPTIONS.map((option) => {
                      const selected = (wireProtocol ?? 'chat_completions') === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => onWireProtocolChange?.(option.id)}
                          className={`p-3 rounded-xl text-left transition-all ${
                            selected
                            ? 'bg-[#E8F0FF] text-[#165DFF] dark:bg-[#16305C]'
                            : 'bg-[#EAF1FB] text-[#5B6B88] hover:bg-[#DCE8F9] dark:bg-[#202024] dark:text-[#B4B7BE]'
                          }`}
                        >
                          <span className="block text-sm font-medium">{t(option.labelKey)}</span>
                          <span className="block text-xs mt-1 opacity-80">{t(option.descriptionKey)}</span>
                        </button>
                      );
                    })}
                  </div>
                  </div>
                  </div>
            )}
          </div>
          </div>

            <div className="px-6 py-4 flex justify-end gap-3 bg-gray-50 dark:bg-[#202024]">
              <button onClick={onClose} className="px-5 py-2.5 rounded-xl text-sm font-medium bg-[#165DFF] text-white hover:bg-[#40a9ff] transition-colors">{t('ok')}</button>
          </div>
          </div>
          </div>
  );
};
