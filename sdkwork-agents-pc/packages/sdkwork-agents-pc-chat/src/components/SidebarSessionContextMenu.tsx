import React from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import {
  Share,
  UserPlus,
  Edit3,
  FolderInput,
  ChevronRight,
  FolderPlus,
  Pin,
  Archive,
  Trash2,
  Folder,
} from "lucide-react";
import { ChatSession, type ChatProject } from "@sdkwork/agents-pc-chat";

interface SidebarSessionContextMenuProps {
  session: ChatSession;
  isPinned: boolean;
  dropdownPos: { top: number; left: number };
  onClose: () => void;
  onTogglePin: (e: React.MouseEvent, id: string) => void;
  onDeleteSession: (e: React.MouseEvent, id: string) => void;
  onRename?: () => void;
  projectsList: ChatProject[];
  onMoveToProject: (project: ChatProject) => void;
  canDelete: boolean;
}

export const SidebarSessionContextMenu: React.FC<
  SidebarSessionContextMenuProps
> = ({
  session,
  isPinned,
  dropdownPos,
  onClose,
  onTogglePin,
  onDeleteSession,
  onRename,
  projectsList,
  onMoveToProject,
  canDelete,
}) => {
  const { t } = useTranslation("chat");
  return createPortal(
    <div
      className="fixed mt-1 w-[180px] bg-[#2A2A2D] rounded-xl py-1.5 z-[9999] animate-in fade-in zoom-in-95 duration-100"
      style={{ top: dropdownPos.top, left: dropdownPos.left }}
      onClick={(e) => e.stopPropagation()}
    >
      <button className="w-full flex items-center gap-3 px-3 py-2 text-[13px] text-zinc-300 hover:text-white hover:bg-white/5 transition-colors text-left">
        <Share size={14} className="text-zinc-400 dark:text-[#8A8E96]" />
        {t("sessionMenu.share")}
      </button>
      <button className="w-full flex items-center gap-3 px-3 py-2 text-[13px] text-zinc-300 hover:text-white hover:bg-white/5 transition-colors text-left">
        <UserPlus size={14} className="text-zinc-400 dark:text-[#8A8E96]" />
        {t("sessionMenu.startGroupChat")}
      </button>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onRename?.();
        }}
        className="w-full flex items-center gap-3 px-3 py-2 text-[13px] text-zinc-300 hover:text-white hover:bg-white/5 transition-colors text-left"
      >
        <Edit3 size={14} className="text-zinc-400 dark:text-[#8A8E96]" />
        {t("sessionMenu.rename")}
      </button>

      <div className="relative group/project">
        <button className="w-full flex items-center justify-between px-3 py-2 text-[13px] text-zinc-300 hover:text-white hover:bg-white/5 transition-colors text-left">
          <div className="flex items-center gap-3">
            <FolderInput size={14} className="text-zinc-400 dark:text-[#8A8E96]" />
            {t("sessionMenu.moveToProject")}
          </div>
          <ChevronRight
            size={14}
            className="text-zinc-500 group-hover/project:text-zinc-400 dark:text-[#B4B7BE]"
          />
        </button>

        {/* Project Submenu */}
        <div className="absolute left-full top-0 ml-1 w-[200px] bg-[#2A2A2D] rounded-xl py-1.5 opacity-0 invisible group-hover/project:opacity-100 group-hover/project:visible transition-all duration-100 z-50">
          <div className="px-1.5 mb-1 pb-1">
            <button className="w-full flex items-center gap-2.5 px-2.5 py-2 text-[13px] text-zinc-300 hover:text-white hover:bg-white/5 rounded-lg transition-colors text-left">
              <FolderPlus size={14} className="text-zinc-400 dark:text-[#8A8E96]" />
              {t("sessionMenu.newProject")}
            </button>
          </div>
          <div className="max-h-[220px] overflow-y-auto custom-scrollbar px-1.5 space-y-0.5">
            {projectsList.map((project) => (
              <button
                key={project.projectId}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 text-[13px] text-zinc-300 hover:text-white hover:bg-indigo-500/10 rounded-lg transition-colors text-left group/item"
                onClick={() => {
                  onClose();
                  onMoveToProject(project);
                }}
              >
                <Folder
                  size={14}
                  className="text-zinc-400 group-hover/item:text-indigo-400 transition-colors dark:text-[#8A8E96]"
                />
                <span className="truncate">{project.name}</span>
              </button>
            ))}
          </div>
          </div>
          </div>
      <div className="h-px bg-white/10 my-1.5 mx-2" />
      <button
        onClick={(e) => {
          onTogglePin(e, session.id);
          onClose();
        }}
        className="w-full flex items-center gap-3 px-3 py-2 text-[13px] text-zinc-300 hover:text-white hover:bg-white/5 transition-colors text-left"
      >
        <Pin size={14} className="text-zinc-400 dark:text-[#8A8E96]" />
        {isPinned ? t("sessionMenu.unpin") : t("sessionMenu.pin")}
      </button>
      <button className="w-full flex items-center gap-3 px-3 py-2 text-[13px] text-zinc-300 hover:text-white hover:bg-white/5 transition-colors text-left">
        <Archive size={14} className="text-zinc-400 dark:text-[#8A8E96]" />
        {t("sessionMenu.archive")}
      </button>
      {canDelete && (
        <button
          onClick={(e) => {
            onDeleteSession(e, session.id);
            onClose();
          }}
          className="w-full flex items-center gap-3 px-3 py-2 text-[13px] text-red-400 hover:text-red-300 hover:bg-red-400/10 transition-colors text-left mt-0.5"
        >
          <Trash2 size={14} />
          {t("sessionMenu.delete")}
        </button>
      )}
    </div>,
    document.body,
  );
};
