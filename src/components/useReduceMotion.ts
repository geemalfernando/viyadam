import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** True when the user asked their phone for less movement. Starts as true, so nothing moves by mistake. */
export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(true);
  useEffect(() => {
    let open = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((v) => open && setReduce(v));
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      open = false;
      listener.remove();
    };
  }, []);
  return reduce;
}
