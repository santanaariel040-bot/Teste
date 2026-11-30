import React, {useState} from 'react';

interface SpinassiLogoProps {
  variant?: 'crest' | 'compact';
  className?: string;
}

const LOGO_SRC = '/assets/aistudio/cc93afce-d097-4da2-b208-575846692ce1_5cbb34e8.png';

export const SpinassiLogo: React.FC<SpinassiLogoProps> = ({
  variant = 'crest',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <div className={`inline-flex items-center px-4 py-2 rounded-lg bg-white border border-[#E6DFD6] ${className}`}>
        <span className="font-serif text-2xl font-bold italic text-[#4A2511]">
          Spinassi Chocolates
        </span>
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div className={`inline-flex items-center ${className}`}>
        <div className="h-16 w-40 rounded-lg bg-white border border-[#E6DFD6] overflow-hidden flex items-center justify-center px-2 py-1">
          <img
            src={LOGO_SRC}
            alt="Logotipo Spinassi Chocolates"
            className="w-full h-full object-contain"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
          />
        </div>
      </div>
    );
  }

  return (
    <div className={`inline-block ${className}`}>
      <div className="w-[250px] sm:w-[290px] h-[126px] sm:h-[144px] rounded-xl bg-white border border-[#E6DFD6] overflow-hidden flex items-center justify-center px-4 py-2">
        <img
          src={LOGO_SRC}
          alt="Logotipo oficial Spinassi Chocolates"
          className="w-full h-full object-contain"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
        />
      </div>
    </div>
  );
};
