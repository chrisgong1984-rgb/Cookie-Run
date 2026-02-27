/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Heart, Trophy, Play, RotateCcw, Pause } from 'lucide-react';

// --- Constants ---
const GRAVITY = 0.6;
const JUMP_FORCE = -10;
const GROUND_HEIGHT = 80;
const PLAYER_X_RATIO = 0.15; // 15% of screen width
const INITIAL_SPEED = 4;
const SPEED_INCREMENT = 0.0003;
const GROUND_HEIGHT_RATIO = 0.15; // 15% of screen height

// --- Types ---
type GameState = 'START' | 'PLAYING' | 'GAMEOVER';

interface GameObject {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Obstacle extends GameObject {
  type: 'fence' | 'box' | 'puddle' | 'tall_fence';
}

interface Collectible extends GameObject {
  type: 'coin' | 'heart' | 'bone';
  collected: boolean;
}

const THEMES = [
  { name: '阳光公园', sky: '#bae6fd', mid: '#7dd3fc', grass: '#4ade80', ground: '#22c55e', accent: '#fef08a' },
  { name: '夕阳街道', sky: '#fdba74', mid: '#f97316', grass: '#fbbf24', ground: '#d97706', accent: '#fee2e2' },
  { name: '星空花园', sky: '#312e81', mid: '#1e1b4b', grass: '#065f46', ground: '#064e3b', accent: '#e0e7ff' },
  { name: '梦幻森林', sky: '#ddd6fe', mid: '#a78bfa', grass: '#8b5cf6', ground: '#7c3aed', accent: '#fae8ff' },
];

// --- Components ---
const MalteseHead = ({ className = "", size = 120 }: { className?: string, size?: number }) => (
  <div style={{ width: size, height: size }} className={`relative ${className}`}>
    {/* Main Head Fluff */}
    <div className="absolute inset-0 bg-white rounded-full shadow-inner border-2 border-gray-100" />
    
    {/* Top Fluff */}
    <div className="absolute -top-2 left-1/4 w-1/2 h-6 bg-white rounded-full" />
    
    {/* Ears */}
    <div className="absolute top-4 -left-4 w-12 h-16 bg-white rounded-full rotate-12 border-l-2 border-gray-50" />
    <div className="absolute top-4 -right-4 w-12 h-16 bg-white rounded-full -rotate-12 border-r-2 border-gray-50" />
    
    {/* Eyes */}
    <div className="absolute top-1/3 left-1/4 w-5 h-6 bg-[#1a1a1a] rounded-full flex items-center justify-center">
      <div className="w-1.5 h-1.5 bg-white rounded-full -translate-x-0.5 -translate-y-1" />
    </div>
    <div className="absolute top-1/3 right-1/4 w-5 h-6 bg-[#1a1a1a] rounded-full flex items-center justify-center">
      <div className="w-1.5 h-1.5 bg-white rounded-full -translate-x-0.5 -translate-y-1" />
    </div>
    
    {/* Muzzle Area */}
    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-16 h-12 bg-white rounded-full shadow-sm" />
    
    {/* Nose */}
    <div className="absolute top-[55%] left-1/2 -translate-x-1/2 w-5 h-4 bg-black rounded-full flex flex-col items-center">
      <div className="flex gap-1 mt-1">
        <div className="w-1 h-1 bg-gray-800 rounded-full" />
        <div className="w-1 h-1 bg-gray-800 rounded-full" />
      </div>
    </div>
    
    {/* Mouth lines */}
    <div className="absolute top-[68%] left-1/2 -translate-x-1/2 w-0.5 h-3 bg-gray-200" />
  </div>
);

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<GameState>('START');
  const [score, setScore] = useState(0);
  const [coins, setCoins] = useState(0);
  const [lives, setLives] = useState(3);
  const [highScore, setHighScore] = useState(() => {
    const saved = localStorage.getItem('maltese_highscore');
    return saved ? parseInt(saved, 10) : 0;
  });

  useEffect(() => {
    localStorage.setItem('maltese_highscore', highScore.toString());
  }, [highScore]);

  // Game Refs
  const gameRef = useRef({
    player: {
      y: 0,
      vy: 0,
      width: 60,
      height: 50,
      isJumping: false,
      jumpCount: 0,
      frame: 0,
      hurtCooldown: 0,
    },
    particles: [] as { x: number, y: number, vx: number, vy: number, life: number, color: string, size: number }[],
    bgParticles: [] as { x: number, y: number, vx: number, vy: number, size: number, opacity: number }[],
    obstacles: [] as Obstacle[],
    collectibles: [] as Collectible[],
    backgrounds: [
      { x: 0, speed: 0.5, color: '#e0f2fe' }, // Sky
      { x: 0, speed: 1.2, color: '#bae6fd' }, // Distant clouds/trees
      { x: 0, speed: 2.5, color: '#86efac' }, // Grass hills
    ],
    speed: INITIAL_SPEED,
    distance: 0,
    lastSpawn: 0,
  });

  const requestRef = useRef<number>(null);

  // --- Initialization ---
  const resetGame = () => {
    const groundHeight = window.innerHeight * GROUND_HEIGHT_RATIO;
    const bgParticles = [];
    for (let i = 0; i < 30; i++) {
      bgParticles.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        size: 1 + Math.random() * 2,
        opacity: 0.1 + Math.random() * 0.4
      });
    }

    gameRef.current = {
      player: {
        y: window.innerHeight - groundHeight - 50,
        vy: 0,
        width: 60,
        height: 50,
        isJumping: false,
        jumpCount: 0,
        frame: 0,
        hurtCooldown: 0,
      },
      particles: [],
      bgParticles,
      obstacles: [],
      collectibles: [],
      backgrounds: [
        { x: 0, speed: 0.5, color: '#e0f2fe' },
        { x: 0, speed: 1.2, color: '#bae6fd' },
        { x: 0, speed: 2.5, color: '#86efac' },
      ],
      speed: INITIAL_SPEED,
      distance: 0,
      lastSpawn: 0,
    };
    setScore(0);
    setCoins(0);
    setLives(3);
    setGameState('PLAYING');
  };

  // --- Drawing Functions ---
  const drawMaltese = (ctx: CanvasRenderingContext2D, x: number, y: number, frame: number, isHurt: boolean, vy: number, isJumping: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    ctx.save();

    // Drop Shadow on ground
    const groundHeight = canvas.height * GROUND_HEIGHT_RATIO;
    const groundY = canvas.height - groundHeight;
    const distanceToGround = groundY - (y + 50);
    const shadowOpacity = Math.max(0, 0.3 - (distanceToGround / 300));
    const shadowWidth = 40 - (distanceToGround / 10);
    
    ctx.fillStyle = `rgba(0, 0, 0, ${shadowOpacity})`;
    ctx.beginPath();
    ctx.ellipse(x + 30, groundY - 5, Math.max(5, shadowWidth), 5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isHurt && Math.floor(Date.now() / 100) % 2 === 0) {
      ctx.globalAlpha = 0.5;
    }

    // Squash and stretch
    let stretchX = 1;
    let stretchY = 1;
    if (isJumping) {
      stretchY = 1 + Math.abs(vy) * 0.02;
      stretchX = 1 - Math.abs(vy) * 0.01;
    }

    const bounce = isJumping ? 0 : Math.sin(frame * 0.2) * 4;
    const jumpY = y + bounce;

    ctx.translate(x + 30, jumpY + 25);
    ctx.scale(stretchX, stretchY);
    ctx.translate(-(x + 30), -(jumpY + 25));

    // Legs
    ctx.lineWidth = 2;
    const legOffset = Math.sin(frame * 0.3) * 10;
    
    const drawLeg = (lx: number, ly: number, ang: number = 0) => {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang);
      const grad = ctx.createLinearGradient(-3, -4, 3, 4);
      grad.addColorStop(0, 'white');
      grad.addColorStop(1, '#f0f0f0');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, 6, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e5e5e5';
      ctx.stroke();
      ctx.restore();
    };

    if (!isJumping) {
      drawLeg(x + 15 - legOffset/2, jumpY + 40);
      drawLeg(x + 25 + legOffset/2, jumpY + 40);
      drawLeg(x + 40 - legOffset, jumpY + 40);
      drawLeg(x + 50 + legOffset, jumpY + 40);
    } else {
      const tuck = Math.min(10, Math.abs(vy) * 2);
      drawLeg(x + 15, jumpY + 40 - tuck, Math.PI/4);
      drawLeg(x + 45, jumpY + 40 - tuck, -Math.PI/4);
    }

    // Body
    const bodyGrad = ctx.createRadialGradient(x + 30, jumpY + 20, 5, x + 30, jumpY + 25, 30);
    bodyGrad.addColorStop(0, 'white');
    bodyGrad.addColorStop(1, '#f9f9f9');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(x + 30, jumpY + 25, 25, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#eee';
    ctx.stroke();

    // Head
    const headGrad = ctx.createRadialGradient(x + 45, jumpY + 10, 5, x + 45, jumpY + 15, 20);
    headGrad.addColorStop(0, 'white');
    headGrad.addColorStop(1, '#f5f5f5');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.arc(x + 45, jumpY + 15, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Ears
    const earAngle = isJumping ? (vy < 0 ? -Math.PI/6 : Math.PI/6) : Math.sin(frame * 0.15) * 0.1;
    const drawEar = (ex: number, ey: number, rot: number) => {
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(rot);
      ctx.fillStyle = 'white';
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#eee';
      ctx.stroke();
      ctx.restore();
    };
    drawEar(x + 35, jumpY + 8, Math.PI / 4 + earAngle);
    drawEar(x + 55, jumpY + 8, -Math.PI / 4 - earAngle);

    // Eyes
    ctx.fillStyle = isHurt ? '#666' : '#1a1a1a';
    if (isHurt) {
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 40, jumpY + 12); ctx.lineTo(x + 44, jumpY + 16);
      ctx.moveTo(x + 44, jumpY + 12); ctx.lineTo(x + 40, jumpY + 16);
      ctx.moveTo(x + 50, jumpY + 12); ctx.lineTo(x + 54, jumpY + 16);
      ctx.moveTo(x + 54, jumpY + 12); ctx.lineTo(x + 50, jumpY + 16);
      ctx.stroke();
    } else {
      const isBlinking = Math.floor(frame / 5) % 30 === 0;
      if (isBlinking) {
        ctx.beginPath();
        ctx.moveTo(x + 39, jumpY + 14); ctx.lineTo(x + 45, jumpY + 14);
        ctx.moveTo(x + 49, jumpY + 14); ctx.lineTo(x + 55, jumpY + 14);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(x + 42, jumpY + 14, 2.5, 0, Math.PI * 2);
        ctx.arc(x + 52, jumpY + 14, 2.5, 0, Math.PI * 2);
        ctx.fill();
        // Eye shine
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.arc(x + 42.5, jumpY + 13.5, 0.8, 0, Math.PI * 2);
        ctx.arc(x + 52.5, jumpY + 13.5, 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Nose
    ctx.fillStyle = 'black';
    ctx.beginPath();
    ctx.arc(x + 47, jumpY + 18, 2, 0, Math.PI * 2);
    ctx.fill();

    // Tail
    const tailWag = Math.sin(frame * 0.4) * 0.6;
    ctx.save();
    ctx.translate(x + 10, jumpY + 20);
    ctx.rotate(tailWag);
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#eee';
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  };

  const drawObstacle = (ctx: CanvasRenderingContext2D, obs: Obstacle) => {
    ctx.save();
    
    // Ground shadow for solid obstacles
    if (obs.type !== 'puddle') {
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ctx.beginPath();
      ctx.ellipse(obs.x + obs.width / 2, obs.y + obs.height, obs.width / 2 + 5, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.shadowBlur = 8;
    ctx.shadowColor = 'rgba(0,0,0,0.15)';
    
    if (obs.type === 'fence' || obs.type === 'tall_fence') {
      // Individual planks for the fence
      const plankCount = obs.type === 'tall_fence' ? 4 : 3;
      const plankWidth = obs.width / (plankCount === 4 ? 4 : 3);
      for (let i = 0; i < plankCount; i++) {
        const px = obs.x + i * plankWidth;
        const pGrad = ctx.createLinearGradient(px, obs.y, px + plankWidth, obs.y);
        pGrad.addColorStop(0, obs.type === 'tall_fence' ? '#4b5563' : '#d97706');
        pGrad.addColorStop(0.5, obs.type === 'tall_fence' ? '#9ca3af' : '#f59e0b');
        pGrad.addColorStop(1, obs.type === 'tall_fence' ? '#374151' : '#b45309');
        
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.roundRect(px + 2, obs.y, plankWidth - 4, obs.height, 4);
        ctx.fill();
        
        // Wood grain lines
        ctx.strokeStyle = 'rgba(0,0,0,0.1)';
        ctx.lineWidth = 1;
        for (let j = 5; j < obs.height; j += 10) {
          ctx.beginPath();
          ctx.moveTo(px + 5, obs.y + j);
          ctx.lineTo(px + plankWidth - 5, obs.y + j + (Math.random() - 0.5) * 5);
          ctx.stroke();
        }
        
        // Nails
        ctx.fillStyle = '#4b5563';
        ctx.beginPath();
        ctx.arc(px + plankWidth/2, obs.y + 8, 2, 0, Math.PI * 2);
        ctx.arc(px + plankWidth/2, obs.y + obs.height - 8, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      
      // Horizontal bars
      const barCount = obs.type === 'tall_fence' ? 2 : 1;
      for (let b = 0; b < barCount; b++) {
        const barY = obs.y + 15 + (b * 40);
        const barGrad = ctx.createLinearGradient(obs.x, barY, obs.x, barY + 8);
        barGrad.addColorStop(0, obs.type === 'tall_fence' ? '#374151' : '#b45309');
        barGrad.addColorStop(1, obs.type === 'tall_fence' ? '#1f2937' : '#92400e');
        ctx.fillStyle = barGrad;
        ctx.fillRect(obs.x, barY, obs.width, 8);
      }

    } else if (obs.type === 'box') {
      // Crate style box
      const grad = ctx.createLinearGradient(obs.x, obs.y, obs.x + obs.width, obs.y + obs.height);
      grad.addColorStop(0, '#92400e');
      grad.addColorStop(1, '#78350f');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(obs.x, obs.y, obs.width, obs.height, 4);
      ctx.fill();
      
      // Frame
      ctx.strokeStyle = '#5b21b6'; // Darker wood
      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.lineWidth = 4;
      ctx.strokeRect(obs.x + 4, obs.y + 4, obs.width - 8, obs.height - 8);
      
      // Diagonal plank
      ctx.beginPath();
      ctx.moveTo(obs.x + 4, obs.y + 4);
      ctx.lineTo(obs.x + obs.width - 4, obs.y + obs.height - 4);
      ctx.stroke();

      // Paw print stamp
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      const cx = obs.x + obs.width / 2;
      const cy = obs.y + obs.height / 2 + 5;
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2); // Main pad
      ctx.arc(cx - 6, cy - 4, 3, 0, Math.PI * 2); // Toes
      ctx.arc(cx - 2, cy - 7, 3, 0, Math.PI * 2);
      ctx.arc(cx + 2, cy - 7, 3, 0, Math.PI * 2);
      ctx.arc(cx + 6, cy - 4, 3, 0, Math.PI * 2);
      ctx.fill();

    } else if (obs.type === 'puddle') {
      // Water puddle with ripples - flatter and stuck to ground
      const groundHeight = ctx.canvas.height * GROUND_HEIGHT_RATIO;
      const groundY = ctx.canvas.height - groundHeight;
      const grad = ctx.createRadialGradient(obs.x + obs.width/2, groundY, 2, obs.x + obs.width/2, groundY, obs.width/2);
      grad.addColorStop(0, '#bfdbfe');
      grad.addColorStop(0.8, '#60a5fa');
      grad.addColorStop(1, '#3b82f6');
      
      ctx.fillStyle = grad;
      ctx.beginPath();
      // Draw exactly at ground level with very small height
      ctx.ellipse(obs.x + obs.width / 2, groundY, obs.width / 2, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      
      // Reflection highlight - flatter
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(obs.x + obs.width * 0.35, groundY - 1, obs.width * 0.1, 1.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      
      // Ripple - flatter
      const rippleScale = (Math.sin(Date.now() / 500) + 1) / 2;
      ctx.strokeStyle = `rgba(255,255,255,${0.15 * (1 - rippleScale)})`;
      ctx.beginPath();
      ctx.ellipse(obs.x + obs.width / 2, groundY, (obs.width / 2) * rippleScale, 2 * rippleScale, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawCollectible = (ctx: CanvasRenderingContext2D, item: Collectible) => {
    if (item.collected) return;
    ctx.save();
    const float = Math.sin(Date.now() / 200) * 5;
    ctx.shadowBlur = 15;
    
    if (item.type === 'coin') {
      ctx.shadowColor = 'rgba(251, 191, 36, 0.5)';
      const grad = ctx.createRadialGradient(item.x + 15, item.y + 15 + float, 2, item.x + 15, item.y + 15 + float, 12);
      grad.addColorStop(0, '#fde68a');
      grad.addColorStop(1, '#fbbf24');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(item.x + item.width / 2, item.y + item.height / 2 + float, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#d97706';
      ctx.font = 'bold 12px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('🐾', item.x + item.width / 2, item.y + item.height / 2 + float + 4);
    } else if (item.type === 'heart') {
      ctx.shadowColor = 'rgba(248, 113, 113, 0.5)';
      const grad = ctx.createLinearGradient(item.x, item.y + float, item.x, item.y + 30 + float);
      grad.addColorStop(0, '#f87171');
      grad.addColorStop(1, '#ef4444');
      ctx.fillStyle = grad;
      ctx.beginPath();
      const cx = item.x + item.width / 2;
      const cy = item.y + item.height / 2 + float;
      ctx.moveTo(cx, cy + 8);
      ctx.bezierCurveTo(cx - 18, cy - 12, cx - 18, cy - 22, cx, cy - 12);
      ctx.bezierCurveTo(cx + 18, cy - 22, cx + 18, cy - 12, cx, cy + 8);
      ctx.fill();
    } else if (item.type === 'bone') {
      ctx.shadowColor = 'rgba(254, 243, 199, 0.5)';
      ctx.fillStyle = '#fef3c7';
      const bx = item.x + 5;
      const by = item.y + item.height / 2 + float;
      ctx.fillRect(bx, by - 4, 30, 8);
      ctx.beginPath();
      ctx.arc(bx, by - 6, 6, 0, Math.PI * 2);
      ctx.arc(bx, by + 6, 6, 0, Math.PI * 2);
      ctx.arc(bx + 30, by - 6, 6, 0, Math.PI * 2);
      ctx.arc(bx + 30, by + 6, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.stroke();
    }
    ctx.restore();
  };

  // --- Game Loop ---
  const update = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    
    if (gameState !== 'PLAYING' || !canvas || !ctx) {
      if (gameState === 'PLAYING') {
        requestRef.current = requestAnimationFrame(update);
      }
      return;
    }

    const game = gameRef.current;
    const { player } = game;
    const groundHeight = canvas.height * GROUND_HEIGHT_RATIO;
    const playerX = canvas.width * PLAYER_X_RATIO;

    // Clear
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Update Speed & Distance
    game.speed += SPEED_INCREMENT;
    game.distance += game.speed;
    const currentScore = Math.floor(game.distance / 10);
    setScore(currentScore);

    // Theme Logic
    const themeIndex = Math.floor(currentScore / 500) % THEMES.length;
    const theme = THEMES[themeIndex];
    game.backgrounds[0].color = theme.sky;
    game.backgrounds[1].color = theme.mid;
    game.backgrounds[2].color = theme.grass;

    // Draw Backgrounds
    game.backgrounds.forEach((bg, i) => {
      bg.x -= game.speed * bg.speed;
      if (bg.x <= -canvas.width) bg.x = 0;
      
      if (i === 0) {
        // Sky Gradient - Richer and softer
        const skyGrad = ctx.createLinearGradient(0, 0, 0, canvas.height * 0.7);
        skyGrad.addColorStop(0, theme.sky);
        skyGrad.addColorStop(1, theme.mid);
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Soft Light Rays / Atmosphere
        ctx.globalAlpha = 0.1;
        ctx.fillStyle = theme.accent;
        for (let r = 0; r < 3; r++) {
          ctx.beginPath();
          ctx.moveTo(canvas.width * (0.2 + r * 0.3), 0);
          ctx.lineTo(canvas.width * (0.4 + r * 0.3), 0);
          ctx.lineTo(canvas.width * (0.1 + r * 0.3), canvas.height);
          ctx.lineTo(canvas.width * (-0.1 + r * 0.3), canvas.height);
          ctx.fill();
        }
        ctx.globalAlpha = 1.0;

        // Sun/Moon
        const sunX = (canvas.width * 0.8 + bg.x * 0.1) % canvas.width;
        const sunY = themeIndex === 2 ? 150 : 100;
        const sunSize = themeIndex === 2 ? 35 : 50;
        
        ctx.save();
        ctx.shadowBlur = 30;
        ctx.shadowColor = theme.accent;
        const sunGrad = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunSize * 2);
        sunGrad.addColorStop(0, theme.accent);
        sunGrad.addColorStop(1, 'transparent');
        ctx.fillStyle = sunGrad;
        ctx.beginPath();
        ctx.arc(sunX, sunY, sunSize * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (themeIndex === 2) { // Stars
          ctx.fillStyle = 'white';
          for (let s = 0; s < 40; s++) {
            const sx = (s * 137.5) % canvas.width;
            const sy = (s * 223.7) % (canvas.height * 0.5);
            ctx.globalAlpha = 0.2 + Math.random() * 0.5;
            ctx.beginPath();
            ctx.arc(sx, sy, 1, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1.0;
        }
      }
      
      if (i === 1) { // Mid layer - Stylized Rounded Mountains
        const groundY = canvas.height - groundHeight;
        ctx.fillStyle = theme.mid;
        ctx.globalAlpha = 0.6;
        for (let j = -canvas.width; j < canvas.width; j += 400) {
          const mx = bg.x + j + canvas.width;
          ctx.beginPath();
          ctx.moveTo(mx, groundY);
          ctx.bezierCurveTo(mx + 100, groundY - 200, mx + 300, groundY - 200, mx + 400, groundY);
          ctx.fill();
          
          // Mountain caps/highlights
          ctx.fillStyle = 'rgba(255,255,255,0.1)';
          ctx.beginPath();
          ctx.moveTo(mx + 150, groundY - 150);
          ctx.bezierCurveTo(mx + 200, groundY - 180, mx + 250, groundY - 180, mx + 300, groundY - 150);
          ctx.fill();
          ctx.fillStyle = theme.mid;
        }
        ctx.globalAlpha = 1.0;
      }

      if (i === 2) { // Near layer - Rolling Hills & Nature
        const groundY = canvas.height - groundHeight;
        for (let j = -canvas.width; j < canvas.width; j += 300) {
          const hx = bg.x + j + canvas.width;
          
          // Hill Gradient
          const hillGrad = ctx.createLinearGradient(hx, groundY - 100, hx, groundY);
          hillGrad.addColorStop(0, theme.grass);
          hillGrad.addColorStop(1, theme.ground);
          ctx.fillStyle = hillGrad;
          
          ctx.beginPath();
          ctx.moveTo(hx, groundY);
          ctx.quadraticCurveTo(hx + 150, groundY - 120, hx + 300, groundY);
          ctx.fill();

          // Cartoon Trees
          if (j % 600 === 0) {
            const tx = hx + 150;
            const ty = groundY - 80;
            // Trunk
            ctx.fillStyle = theme.ground;
            ctx.fillRect(tx - 4, ty, 8, 80);
            // Leaves (Rounded)
            ctx.fillStyle = theme.grass;
            ctx.beginPath();
            ctx.arc(tx, ty, 25, 0, Math.PI * 2);
            ctx.arc(tx - 15, ty + 15, 20, 0, Math.PI * 2);
            ctx.arc(tx + 15, ty + 15, 20, 0, Math.PI * 2);
            ctx.fill();
            // Leaf highlight
            ctx.fillStyle = 'rgba(255,255,255,0.1)';
            ctx.beginPath();
            ctx.arc(tx - 5, ty - 5, 10, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    });

    // Vignette Effect for texture
    const vignetteGrad = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, canvas.width * 0.4, canvas.width / 2, canvas.height / 2, canvas.width * 0.8);
    vignetteGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignetteGrad.addColorStop(1, 'rgba(0, 0, 0, 0.2)');
    ctx.fillStyle = vignetteGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Background Particles (Atmospheric)
    game.bgParticles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0) p.x = canvas.width;
      if (p.x > canvas.width) p.x = 0;
      if (p.y < 0) p.y = canvas.height;
      if (p.y > canvas.height) p.y = 0;
      
      ctx.fillStyle = `rgba(255, 255, 255, ${p.opacity})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    });

    // Draw Ground
    const groundGrad = ctx.createLinearGradient(0, canvas.height - groundHeight, 0, canvas.height);
    groundGrad.addColorStop(0, theme.ground);
    groundGrad.addColorStop(1, theme.ground === '#22c55e' ? '#16a34a' : '#92400e');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, canvas.height - groundHeight, canvas.width, groundHeight);
    
    // Ground texture
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    for (let j = 0; j < canvas.width; j += 50) {
      ctx.fillRect(j + (game.distance % 50), canvas.height - groundHeight + 20, 2, 2);
    }

    // Player Physics
    player.vy += GRAVITY;
    player.y += player.vy;
    player.frame++;

    const playerGroundY = canvas.height - groundHeight - player.height;
    if (player.y > playerGroundY) {
      player.y = playerGroundY;
      player.vy = 0;
      player.isJumping = false;
      player.jumpCount = 0;
      
      // Dust particles when running
      if (Math.random() > 0.7) {
        const playerX = canvas.width * PLAYER_X_RATIO;
        game.particles.push({
          x: playerX + 10,
          y: canvas.height - groundHeight - 5,
          vx: -game.speed * 0.5,
          vy: -Math.random() * 2,
          life: 1,
          color: 'rgba(255,255,255,0.5)',
          size: 2 + Math.random() * 4
        });
      }
    }

    if (player.hurtCooldown > 0) player.hurtCooldown--;

    // Update Particles
    game.particles = game.particles.filter(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.02;
      ctx.fillStyle = p.color.replace('0.5', (p.life * 0.5).toString());
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      return p.life > 0;
    });

    // Spawning
    if (game.distance - game.lastSpawn > 1200 + Math.random() * 800) {
      game.lastSpawn = game.distance;
      const rand = Math.random();
      let type: Obstacle['type'] = 'fence';
      if (rand > 0.8) type = 'tall_fence';
      else if (rand > 0.6) type = 'box';
      else if (rand > 0.3) type = 'fence';
      else type = 'puddle';

      const height = type === 'tall_fence' ? 110 : (type === 'puddle' ? 10 : 40);
      game.obstacles.push({
        x: canvas.width,
        y: canvas.height - groundHeight - height,
        width: 40,
        height: height,
        type: type
      });

      // Spawn items too - lower probability for helpful items
      if (Math.random() > 0.6) {
        const itemType = Math.random() > 0.95 ? 'heart' : (Math.random() > 0.85 ? 'bone' : 'coin');
        game.collectibles.push({
          x: canvas.width + 200,
          y: canvas.height - GROUND_HEIGHT - 100 - Math.random() * 100,
          width: 30,
          height: 30,
          type: itemType as any,
          collected: false
        });
      }
    }

    // Update & Draw Obstacles
    game.obstacles = game.obstacles.filter(obs => {
      obs.x -= game.speed;
      drawObstacle(ctx, obs);

      // Collision
      const playerX = canvas.width * PLAYER_X_RATIO;
      if (
        player.hurtCooldown === 0 &&
        playerX < obs.x + obs.width &&
        playerX + player.width > obs.x &&
        player.y < obs.y + obs.height &&
        player.y + player.height > obs.y
      ) {
        setLives(prev => {
          const next = prev - 1;
          if (next <= 0) {
            setGameState('GAMEOVER');
            if (score > highScore) setHighScore(score);
          }
          return next;
        });
        player.hurtCooldown = 60;
        return false;
      }
      return obs.x > -100;
    });

    // Update & Draw Collectibles
    game.collectibles = game.collectibles.filter(item => {
      item.x -= game.speed;
      drawCollectible(ctx, item);

      const playerX = canvas.width * PLAYER_X_RATIO;
      if (!item.collected &&
        playerX < item.x + item.width &&
        playerX + player.width > item.x &&
        player.y < item.y + item.height &&
        player.y + player.height > item.y
      ) {
        item.collected = true;
        
        // Collect particles
        for (let i = 0; i < 10; i++) {
          game.particles.push({
            x: item.x + 15,
            y: item.y + 15,
            vx: (Math.random() - 0.5) * 10,
            vy: (Math.random() - 0.5) * 10,
            life: 1,
            color: item.type === 'coin' ? 'rgba(251, 191, 36, 0.8)' : 'rgba(248, 113, 113, 0.8)',
            size: 2 + Math.random() * 3
          });
        }

        if (item.type === 'coin') setCoins(c => c + 1);
        if (item.type === 'heart') setLives(l => Math.min(l + 1, 5));
        if (item.type === 'bone') {
          game.speed += 2; // Temporary boost
          setTimeout(() => game.speed -= 2, 2000);
        }
        return false;
      }
      return item.x > -100;
    });

    // Draw Player
    drawMaltese(ctx, playerX, player.y, player.frame, player.hurtCooldown > 0, player.vy, player.isJumping);

    requestRef.current = requestAnimationFrame(update);
  };

  useEffect(() => {
    const handleResize = () => {
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth;
        canvasRef.current.height = window.innerHeight;
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        jump();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [gameState]);

  useEffect(() => {
    if (gameState === 'PLAYING') {
      requestRef.current = requestAnimationFrame(update);
    } else {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [gameState]);

  const jump = () => {
    if (gameState !== 'PLAYING') return;
    const { player } = gameRef.current;
    if (player.jumpCount < 2) {
      player.vy = JUMP_FORCE;
      player.isJumping = true;
      player.jumpCount++;
    }
  };

  return (
    <div className="relative w-full h-screen overflow-hidden bg-sky-100 font-sans select-none touch-none" onClick={jump}>
      <canvas
        ref={canvasRef}
        className="block w-full h-full"
      />

      {/* HUD */}
      {gameState === 'PLAYING' && (
        <div className="absolute top-0 left-0 w-full p-6 flex justify-between items-start pointer-events-none">
          <div className="flex flex-col gap-2">
            <div className="flex gap-1">
              {Array.from({ length: 5 }).map((_, i) => (
                <Heart
                  key={i}
                  className={`w-8 h-8 transition-all duration-300 ${i < lives ? 'fill-red-500 text-red-500' : 'text-gray-300'}`}
                />
              ))}
            </div>
            <div className="bg-white/80 backdrop-blur-sm px-4 py-2 rounded-2xl border-2 border-amber-200 flex items-center gap-2 shadow-sm">
              <span className="text-2xl">🐾</span>
              <span className="text-xl font-bold text-amber-700">{coins}</span>
            </div>
          </div>
          <div className="bg-white/80 backdrop-blur-sm px-6 py-3 rounded-2xl border-2 border-sky-200 shadow-sm text-right">
            <div className="text-xs uppercase tracking-widest text-sky-600 font-bold">Distance</div>
            <div className="text-3xl font-black text-sky-900 tabular-nums">{score}m</div>
          </div>
        </div>
      )}

      {/* Start Screen */}
      <AnimatePresence>
        {gameState === 'START' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-gradient-to-b from-sky-300/60 to-white/40 backdrop-blur-md flex flex-col items-center justify-center p-8 text-center"
          >
            {/* Cartoon Clouds in Start Screen */}
            <div className="absolute top-20 left-10 opacity-20 animate-pulse">☁️</div>
            <div className="absolute top-40 right-20 opacity-20 animate-bounce">☁️</div>
            <div className="absolute bottom-40 left-20 opacity-20 animate-pulse">☁️</div>

            <motion.div
              initial={{ y: -50, scale: 0.8 }}
              animate={{ y: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 100 }}
              className="mb-12 relative"
            >
              <div className="absolute -top-16 left-1/2 -translate-x-1/2">
                <MalteseHead size={140} className="animate-bounce" />
              </div>
              <h1 className="text-6xl md:text-8xl font-black text-sky-900 mb-4 drop-shadow-[0_5px_0_rgba(255,255,255,1)]">
                小马尔济斯<br />
                <span className="text-amber-500 drop-shadow-[0_4px_0_rgba(255,255,255,1)]">午后大冒险</span>
              </h1>
              <div className="inline-block bg-white/80 px-6 py-2 rounded-full shadow-sm border-2 border-sky-100">
                <p className="text-xl text-sky-700 font-bold">带上曲奇，开启一段治愈的旅程吧！</p>
              </div>
            </motion.div>

            <div className="flex flex-col gap-6 w-full max-w-xs relative z-10">
              <button
                onClick={(e) => { e.stopPropagation(); resetGame(); }}
                className="group relative bg-amber-500 hover:bg-amber-600 text-white text-3xl font-black py-8 px-12 rounded-[2rem] shadow-[0_10px_0_rgb(217,119,6)] transition-all transform hover:-translate-y-1 active:translate-y-1 active:shadow-none flex items-center justify-center gap-4"
              >
                <div className="bg-white p-2 rounded-full">
                  <Play className="fill-amber-500 text-amber-500 w-8 h-8" />
                </div>
                开始游戏
              </button>
              
              <div className="bg-white/60 backdrop-blur-sm p-4 rounded-3xl border-2 border-sky-200/50">
                <div className="text-sky-600 text-sm font-black uppercase tracking-widest mb-2">操作指南</div>
                <div className="flex justify-center gap-4 text-sky-800 font-bold">
                  <span className="flex items-center gap-1">⌨️ 空格键</span>
                  <span className="flex items-center gap-1">👆 点击屏幕</span>
                </div>
                <div className="text-xs text-sky-500 mt-2 font-medium">支持二段跳，避开障碍物！</div>
              </div>
            </div>

            {highScore > 0 && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
                className="mt-12 flex items-center gap-3 text-amber-700 font-black text-2xl bg-white/40 px-6 py-3 rounded-full border-2 border-amber-200/50"
              >
                <Trophy className="w-8 h-8 text-amber-500" /> 最高纪录: {highScore}m
              </motion.div>
            )}
          </motion.div>
        )}

        {/* Game Over Screen */}
        {gameState === 'GAMEOVER' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="absolute inset-0 bg-red-50/80 backdrop-blur-xl flex flex-col items-center justify-center p-8 text-center"
          >
            <div className="mb-8 flex flex-col items-center">
              <MalteseHead size={160} className="mb-6 grayscale opacity-80" />
              <h2 className="text-5xl font-black text-red-900 mb-2">曲奇累了...</h2>
              <p className="text-xl text-red-700 font-bold">今天跑了很远呢，休息一下吧！</p>
            </div>

            <div className="grid grid-cols-2 gap-4 mb-12 w-full max-w-md">
              <div className="bg-white p-6 rounded-3xl shadow-sm border-2 border-red-100">
                <div className="text-sm text-red-400 font-bold uppercase">本次距离</div>
                <div className="text-4xl font-black text-red-900">{score}m</div>
              </div>
              <div className="bg-white p-6 rounded-3xl shadow-sm border-2 border-amber-100">
                <div className="text-sm text-amber-400 font-bold uppercase">收集金币</div>
                <div className="text-4xl font-black text-amber-900">{coins}</div>
              </div>
            </div>

            <button
              onClick={(e) => { e.stopPropagation(); setGameState('START'); }}
              className="bg-sky-500 hover:bg-sky-600 text-white text-2xl font-bold py-6 px-12 rounded-3xl shadow-lg shadow-sky-200 transition-all transform hover:scale-105 active:scale-95 flex items-center justify-center gap-3"
            >
              <RotateCcw /> 返回主页
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Decorative Elements */}
      <div className="absolute bottom-4 right-4 text-sky-300/50 font-black text-4xl pointer-events-none">
        MALTESE RUN
      </div>
    </div>
  );
}
