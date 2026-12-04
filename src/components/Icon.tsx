import {
  Search, Plus, Star, Copy, Pencil, Trash2, Delete, ChevronLeft, Lock, LockOpen, ShieldCheck, KeyRound, Link2,
  Download, Upload, Sun, Moon, SlidersHorizontal, LayoutGrid, List, WrapText, ChartColumn, WifiOff, Command, Check,
  CircleAlert, LogOut, Eye, EyeOff, Sparkles, X, Library, RefreshCw, Code, Clock, House, ChevronDown, Image, Play,
  Pause, Music, Square, Folder, Ellipsis, Bold, Italic, Underline, Strikethrough, ListOrdered, SquareCheck, Quote,
  Minus, Undo2, Redo2, History, CopyPlus, Share2, Settings, Monitor, Info, TriangleAlert, CircleCheck, Mail, Terminal,
  FileText, Users, FolderPlus, Keyboard, RotateCcw, ArrowRight, ArrowLeft, ExternalLink, ImagePlus, ChevronRight,
  type LucideIcon,
} from "lucide-react";

/* The app's icon names, drawn with Lucide (the set the Kept design uses). Keeping our own names
   means screens ask for "trash" or "vault" and the mapping lives in one place. */
const ICONS = {
  search: Search, plus: Plus, star: Star, copy: Copy, edit: Pencil, trash: Trash2, backspace: Delete,
  back: ChevronLeft, arrowLeft: ArrowLeft, arrowRight: ArrowRight, lock: Lock, unlock: LockOpen, shield: ShieldCheck,
  key: KeyRound, link: Link2, download: Download, upload: Upload, sun: Sun, moon: Moon, monitor: Monitor,
  sliders: SlidersHorizontal, grid: LayoutGrid, list: List, wrap: WrapText, chart: ChartColumn, wifioff: WifiOff,
  command: Command, check: Check, alert: CircleAlert, warning: TriangleAlert, info: Info, ok: CircleCheck,
  logout: LogOut, eye: Eye, eyeoff: EyeOff, sparkles: Sparkles, x: X, library: Library, refresh: RefreshCw,
  code: Code, clock: Clock, home: House, chevron: ChevronDown, chevronRight: ChevronRight, image: Image,
  imagePlus: ImagePlus, play: Play, pause: Pause, music: Music, stop: Square, folder: Folder, folderPlus: FolderPlus,
  more: Ellipsis, bold: Bold, italic: Italic, underline: Underline, strike: Strikethrough, listOrdered: ListOrdered,
  checkSquare: SquareCheck, quote: Quote, minus: Minus, undo: Undo2, redo: Redo2, history: History,
  duplicate: CopyPlus, share: Share2, settings: Settings, mail: Mail, terminal: Terminal, file: FileText,
  users: Users, keyboard: Keyboard, restore: RotateCcw, external: ExternalLink,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 18, className = "", fill = false, strokeWidth = 1.9, style }: {
  name: IconName; size?: number; className?: string; fill?: boolean; strokeWidth?: number; style?: React.CSSProperties;
}) {
  const C = ICONS[name];
  return <C size={size} strokeWidth={strokeWidth} aria-hidden="true" fill={fill ? "currentColor" : "none"}
    className={`shrink-0 ${className}`} style={style} />;
}
