import React, { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import { getProductImageSources } from '../../utils/shopImageUtils';

interface ProductImageProps {
  product?: {
    name?: string;
    imageUrl?: string;
    localImageUrl?: string;
    altImageUrl?: string;
  } | null;
  alt?: string;
  style?: React.CSSProperties;
  className?: string;
  fallbackIcon?: React.ReactNode;
}

export const ProductImage: React.FC<ProductImageProps> = ({
  product,
  alt,
  style,
  className,
  fallbackIcon,
}) => {
  const { primarySrc, fallbackSrc } = getProductImageSources(product);
  const [activeSrc, setActiveSrc] = useState<string | undefined>(primarySrc);
  const [failedAll, setFailedAll] = useState(false);

  useEffect(() => {
    setActiveSrc(primarySrc);
    setFailedAll(false);
  }, [primarySrc, fallbackSrc]);

  if (!activeSrc || failedAll) {
    return <>{fallbackIcon ?? <Package size={20} color="var(--color-text-light)" />}</>;
  }

  return (
    <img
      src={activeSrc}
      alt={alt || product?.name || 'Product'}
      className={className}
      style={style}
      onError={() => {
        if (fallbackSrc && activeSrc !== fallbackSrc) {
          setActiveSrc(fallbackSrc);
        } else {
          setFailedAll(true);
        }
      }}
    />
  );
};
