import React, { createContext, useContext, useState, useCallback, useRef } from 'react';

interface CheckpointModalContextType {
  openModal: (onSelect: (checkpoint: string) => void, currentValue?: string) => void;
  closeModal: () => void;
  isOpen: boolean;
  onSelect: ((checkpoint: string) => void) | null;
  currentValue: string;
}

const CheckpointModalContext = createContext<CheckpointModalContextType | undefined>(undefined);

export const useCheckpointModal = () => {
  const context = useContext(CheckpointModalContext);
  if (!context) {
    throw new Error('useCheckpointModal must be used within CheckpointModalProvider');
  }
  return context;
};

interface CheckpointModalProviderProps {
  children: React.ReactNode;
}

export const CheckpointModalProvider: React.FC<CheckpointModalProviderProps> = ({ children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [currentValue, setCurrentValue] = useState<string>('');
  const onSelectCallbackRef = useRef<((checkpoint: string) => void) | null>(null);

  const openModal = useCallback((onSelect: (checkpoint: string) => void, currentValue = '') => {
    onSelectCallbackRef.current = onSelect;
    setCurrentValue(currentValue);
    setIsOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setIsOpen(false);
    onSelectCallbackRef.current = null;
    setCurrentValue('');
  }, []);

  const handleSelect = useCallback((checkpoint: string) => {
    if (onSelectCallbackRef.current) {
      onSelectCallbackRef.current(checkpoint);
    }
    closeModal();
  }, [closeModal]);

  return (
    <CheckpointModalContext.Provider
      value={{
        openModal,
        closeModal,
        isOpen,
        onSelect: handleSelect,
        currentValue,
      }}
    >
      {children}
    </CheckpointModalContext.Provider>
  );
};

