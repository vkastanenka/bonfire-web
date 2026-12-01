import {
  useRef,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { useVirtualizer } from "@tanstack/react-virtual";

export interface VirtualListProps<T> {
  items: T[];
  estimateSize: number;
  scrollMargin?: number;
  overscan?: number;
  className?: string;
  style?: CSSProperties;
  horizontal?: boolean;
  containerRef?: RefObject<HTMLDivElement | null>;
  renderItem: (item: T, index: number) => ReactNode;
}

export const VirtualList = <T,>({
  items,
  estimateSize,
  scrollMargin = 0,
  overscan = 3,
  className,
  style,
  horizontal = false,
  containerRef,
  renderItem,
}: VirtualListProps<T>) => {
  const internalRef = useRef<HTMLDivElement>(null);

  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => containerRef?.current ?? internalRef.current,
    estimateSize: () => estimateSize,
    scrollMargin,
    horizontal,
    overscan,
  });

  const totalSize = virtualizer.getTotalSize();

  const outerStyle: CSSProperties = {
    position: "relative",
    width: "100%",
    height: containerRef
      ? horizontal
        ? "100%"
        : `${totalSize}px`
      : horizontal
        ? `${estimateSize}px`
        : "100%",
    overflow: !containerRef ? "auto" : undefined,
    ...style,
  };

  const innerStyle: CSSProperties = {
    position: "relative",
    width: horizontal ? `${totalSize}px` : "100%",
    height: horizontal ? "100%" : `${totalSize}px`,
  };

  return (
    <div ref={internalRef} className={className} style={outerStyle}>
      <div style={innerStyle}>
        {virtualizer.getVirtualItems().map((virtualRow) => (
          <div
            key={virtualRow.key}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: horizontal ? `${virtualRow.size}px` : "100%",
              height: horizontal ? "100%" : `${virtualRow.size}px`,
              transform: horizontal
                ? `translateX(${virtualRow.start - scrollMargin}px)`
                : `translateY(${virtualRow.start - scrollMargin}px)`,
            }}
          >
            {renderItem(items[virtualRow.index], virtualRow.index)}
          </div>
        ))}
      </div>
    </div>
  );
};
