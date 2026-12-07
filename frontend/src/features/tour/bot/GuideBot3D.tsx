import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { Group, Mesh } from 'three';

export interface GuideBotProps {
  /** -1 target is to the left, 1 to the right, 0 none. */
  look: number;
  speaking: boolean;
}

const BLUE = '#0F52BA';
const LIME = '#ACDC04';
const FRAME_MS = 40; // ~25 fps: modest, and the loop stops while the tab is hidden

/** Drives a demand-mode canvas at a fixed modest rate; paused while the tab is hidden. */
function Ticker() {
  const invalidate = useThree((s) => s.invalidate);
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    let id = 0;
    const run = () => {
      window.clearInterval(id);
      if (!document.hidden) id = window.setInterval(() => invalidate(), FRAME_MS);
    };
    run();
    document.addEventListener('visibilitychange', run);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', run);
      gl.dispose();
      gl.forceContextLoss();
    };
  }, [invalidate, gl]);
  return null;
}

function Bot({ look, speaking }: GuideBotProps) {
  const root = useRef<Group>(null);
  const head = useRef<Group>(null);
  const armR = useRef<Group>(null);
  const mouth = useRef<Mesh>(null);
  const eyeL = useRef<Mesh>(null);
  const eyeR = useRef<Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (root.current) root.current.position.y = Math.sin(t * 1.6) * 0.06;
    if (head.current) head.current.rotation.y += (look * 0.55 - head.current.rotation.y) * 0.12;
    if (armR.current) armR.current.rotation.z = t < 2.4 ? -2.3 + Math.sin(t * 9) * 0.35 : -0.25;
    const blink = t % 4 < 0.12 ? 0.1 : 1;
    for (const e of [eyeL.current, eyeR.current]) {
      if (!e) continue;
      e.scale.y = blink;
      (e.material as unknown as { emissiveIntensity: number }).emissiveIntensity = speaking ? 1.1 + Math.sin(t * 14) * 0.5 : 0.9;
    }
    if (mouth.current) mouth.current.scale.y = speaking ? 0.5 + Math.abs(Math.sin(t * 13)) * 1.2 : 0.35;
  });

  return (
    <group ref={root}>
      <group ref={head} position={[0, 0.75, 0]}>
        <mesh scale={[1, 0.88, 0.95]}>
          <sphereGeometry args={[0.8, 32, 24]} />
          <meshStandardMaterial color={BLUE} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.02, 0.62]} scale={[1, 0.62, 0.35]}>
          <sphereGeometry args={[0.62, 24, 16]} />
          <meshStandardMaterial color="#0B2A5E" roughness={0.2} />
        </mesh>
        <mesh ref={eyeL} position={[-0.24, 0.1, 0.78]}>
          <sphereGeometry args={[0.1, 16, 12]} />
          <meshStandardMaterial color={LIME} emissive={LIME} emissiveIntensity={0.9} />
        </mesh>
        <mesh ref={eyeR} position={[0.24, 0.1, 0.78]}>
          <sphereGeometry args={[0.1, 16, 12]} />
          <meshStandardMaterial color={LIME} emissive={LIME} emissiveIntensity={0.9} />
        </mesh>
        <mesh ref={mouth} position={[0, -0.14, 0.8]}>
          <boxGeometry args={[0.22, 0.05, 0.03]} />
          <meshStandardMaterial color={LIME} emissive={LIME} emissiveIntensity={0.7} />
        </mesh>
        <mesh position={[0, 0.88, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.3, 8]} />
          <meshStandardMaterial color={BLUE} />
        </mesh>
        <mesh position={[0, 1.07, 0]}>
          <sphereGeometry args={[0.08, 16, 12]} />
          <meshStandardMaterial color={LIME} emissive={LIME} emissiveIntensity={1} />
        </mesh>
      </group>
      <mesh position={[0, -0.35, 0]}>
        <capsuleGeometry args={[0.38, 0.35, 8, 20]} />
        <meshStandardMaterial color={BLUE} roughness={0.4} />
      </mesh>
      <mesh position={[0, -0.3, 0.37]}>
        <sphereGeometry args={[0.07, 12, 8]} />
        <meshStandardMaterial color={LIME} emissive={LIME} emissiveIntensity={0.8} />
      </mesh>
      <group position={[-0.5, -0.15, 0]} rotation={[0, 0, 0.25]}>
        <mesh position={[0, -0.22, 0]}>
          <capsuleGeometry args={[0.09, 0.3, 6, 12]} />
          <meshStandardMaterial color={BLUE} />
        </mesh>
      </group>
      <group ref={armR} position={[0.5, -0.15, 0]} rotation={[0, 0, -0.25]}>
        <mesh position={[0, -0.22, 0]}>
          <capsuleGeometry args={[0.09, 0.3, 6, 12]} />
          <meshStandardMaterial color={BLUE} />
        </mesh>
      </group>
    </group>
  );
}

export default function GuideBot3D(props: GuideBotProps) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.5]}
      camera={{ position: [0, 0.25, 5.6], fov: 36 }}
      gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
      aria-hidden="true"
    >
      <ambientLight intensity={0.9} />
      <directionalLight position={[2, 3, 4]} intensity={1.6} />
      <Ticker />
      <Bot {...props} />
    </Canvas>
  );
}
