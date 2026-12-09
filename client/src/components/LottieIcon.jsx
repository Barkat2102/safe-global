import { memo, useMemo } from 'react';
import Lottie from 'lottie-react';
import { pulseLottie, spinnerLottie, successLottie } from '../lib/lottieData.js';

const MAKERS = { spinner: spinnerLottie, success: successLottie, pulse: pulseLottie };
function LottieIcon({ kind = 'spinner', size = 48, color, loop = true }) {
  const data = useMemo(() => MAKERS[kind](color), [kind, color]);
  return <Lottie animationData={data} loop={loop} autoplay style={{ width: size, height: size }} />;
}
export default memo(LottieIcon);
