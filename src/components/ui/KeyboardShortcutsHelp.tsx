import React from 'react';
import { X, Navigation, Edit, Move, Keyboard } from 'lucide-react';

interface KeyboardShortcutsHelpProps {
  isOpen: boolean;
  onClose: () => void;
}

export const KeyboardShortcutsHelp: React.FC<KeyboardShortcutsHelpProps> = ({ isOpen, onClose }) => {
  const shortcuts = [
    {
      category: 'Navigation',
      icon: Navigation,
      color: 'text-blue-500',
      bgColor: 'bg-blue-500/10',
      items: [
        { keys: ['Escape'], description: 'Deselect all nodes' },
        { keys: ['⌘/Ctrl', 'A'], description: 'Select all nodes' },
      ],
    },
    {
      category: 'Editing',
      icon: Edit,
      color: 'text-purple-500',
      bgColor: 'bg-purple-500/10',
      items: [
        { keys: ['Delete'], description: 'Delete selected nodes' },
        { keys: ['Backspace'], description: 'Delete selected nodes' },
        { keys: ['⌘/Ctrl', 'Shift', 'Delete'], description: 'Clear entire workflow' },
      ],
    },
    {
      category: 'Canvas',
      icon: Move,
      color: 'text-green-500',
      bgColor: 'bg-green-500/10',
      items: [
        { keys: ['Mouse Drag'], description: 'Pan canvas' },
        { keys: ['Scroll'], description: 'Zoom in/out' },
        { keys: ['⌘/Ctrl', 'Scroll'], description: 'Fine zoom control' },
      ],
    },
    {
      category: 'Execution',
      icon: Keyboard,
      color: 'text-orange-500',
      bgColor: 'bg-orange-500/10',
      items: [
        { keys: ['⌘/Ctrl', 'Enter'], description: 'Execute workflow' },
      ],
    },
  ];

  // Close on Escape key
  React.useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      return () => document.removeEventListener('keydown', handleEscape);
    }
  }, [isOpen, onClose]);

  // Prevent body scroll when modal is open
  React.useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = '';
      };
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-in fade-in-0 duration-200"
      onClick={onClose}
    >
      <div 
        className="bg-white rounded-2xl max-w-3xl w-full overflow-hidden border border-gray-200 shadow-2xl ring-1 ring-gray-900/5 animate-in zoom-in-95 slide-in-from-bottom-4 duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Enhanced Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-gradient-to-r from-white to-gray-50">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center shadow-lg">
              <Keyboard className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-gray-900">Keyboard Shortcuts</h2>
              <p className="text-sm text-gray-600 mt-1">Quick reference guide for workflow editor</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-900 p-2 rounded-lg hover:bg-gray-100 transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Enhanced Content */}
        <div className="p-6 max-h-[65vh] overflow-y-auto">
          <div className="grid gap-6">
            {shortcuts.map((section) => {
              const IconComponent = section.icon;
              return (
                <div key={section.category} className="space-y-3">
                  {/* Category Header */}
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-lg ${section.bgColor} flex items-center justify-center`}>
                      <IconComponent className={`w-5 h-5 ${section.color}`} />
                    </div>
                    <h3 className="text-base font-bold text-gray-900 tracking-tight">
                      {section.category}
                    </h3>
                    <div className="flex-1 h-px bg-gray-200" />
                  </div>
                  
                  {/* Shortcuts List */}
                  <div className="space-y-2.5 pl-13">
                    {section.items.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-3.5 rounded-xl bg-gray-50 hover:bg-gray-100 border border-gray-200 hover:border-gray-300 transition-all group"
                      >
                        <span className="text-sm font-medium text-gray-900 group-hover:text-gray-900">
                          {item.description}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {item.keys.map((key, keyIdx) => (
                            <React.Fragment key={keyIdx}>
                              <kbd className="px-3 py-1.5 text-xs font-semibold bg-white border border-gray-300 rounded-md shadow-sm text-gray-900 min-w-8 text-center">
                                {key}
                              </kbd>
                              {keyIdx < item.keys.length - 1 && (
                                <span className="text-gray-500 text-xs font-medium">+</span>
                              )}
                            </React.Fragment>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Enhanced Footer */}
        <div className="p-5 border-t border-gray-200 bg-gray-50">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-600 flex items-center gap-2">
              <span>Press</span>
              <kbd className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-gray-300 rounded-md shadow-sm text-gray-900">
                ?
              </kbd>
              <span>or</span>
              <kbd className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-gray-300 rounded-md shadow-sm text-gray-900">
                Esc
              </kbd>
              <span>to close</span>
            </p>
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
            >
              Got it
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

