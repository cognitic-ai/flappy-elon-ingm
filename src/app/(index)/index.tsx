import { useEffect, useState, useRef } from "react";
import { View, Text, Pressable, useWindowDimensions, Platform } from "react-native";
import { Image } from "expo-image";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  Easing,
  runOnJS,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import * as AC from "@bacons/apple-colors";

const GRAVITY = 0.6;
const JUMP_VELOCITY = -12;
const PIPE_WIDTH = 60;
const PIPE_GAP = 200;
const PIPE_SPEED = 3;
const PLAYER_SIZE = 50;

export default function FlappyBirdGame() {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const [gameStarted, setGameStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);

  const playerY = useSharedValue(screenHeight / 2);
  const playerVelocity = useRef(0);
  const playerRotation = useSharedValue(0);

  const [pipes, setPipes] = useState<Array<{ x: number; gapY: number; scored: boolean }>>([]);

  const gameLoopRef = useRef<NodeJS.Timeout | null>(null);

  const jump = () => {
    if (gameOver) return;

    if (!gameStarted) {
      setGameStarted(true);
    }

    playerVelocity.current = JUMP_VELOCITY;
    playerRotation.value = withSequence(
      withTiming(-25, { duration: 100 }),
      withTiming(0, { duration: 300, easing: Easing.out(Easing.quad) })
    );

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const resetGame = () => {
    setGameOver(false);
    setGameStarted(false);
    setScore(0);
    playerY.value = screenHeight / 2;
    playerVelocity.current = 0;
    playerRotation.value = 0;
    setPipes([]);
  };

  useEffect(() => {
    if (!gameStarted || gameOver) {
      if (gameLoopRef.current) {
        clearInterval(gameLoopRef.current);
      }
      return;
    }

    // Initialize first pipe
    if (pipes.length === 0) {
      setPipes([{
        x: screenWidth,
        gapY: Math.random() * (screenHeight - PIPE_GAP - 200) + 100,
        scored: false,
      }]);
    }

    gameLoopRef.current = setInterval(() => {
      // Update player position
      playerVelocity.current += GRAVITY;
      const newY = playerY.value + playerVelocity.current;

      // Check ground and ceiling collision
      if (newY > screenHeight - PLAYER_SIZE || newY < 0) {
        runOnJS(setGameOver)(true);
        if (Platform.OS !== "web") {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        }
        return;
      }

      playerY.value = newY;

      // Rotation based on velocity
      if (playerVelocity.current > 0) {
        playerRotation.value = Math.min(playerVelocity.current * 3, 90);
      }

      // Update pipes
      setPipes((currentPipes) => {
        let newPipes = currentPipes.map((pipe) => ({
          ...pipe,
          x: pipe.x - PIPE_SPEED,
        }));

        // Check collision with pipes
        const playerX = 50;
        const playerBottom = newY + PLAYER_SIZE;
        const playerTop = newY;

        for (const pipe of newPipes) {
          if (
            playerX + PLAYER_SIZE > pipe.x &&
            playerX < pipe.x + PIPE_WIDTH
          ) {
            if (playerTop < pipe.gapY || playerBottom > pipe.gapY + PIPE_GAP) {
              runOnJS(setGameOver)(true);
              if (Platform.OS !== "web") {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
              }
              return currentPipes;
            }

            // Score point
            if (!pipe.scored && playerX > pipe.x + PIPE_WIDTH / 2) {
              runOnJS(setScore)((s) => s + 1);
              pipe.scored = true;
              if (Platform.OS !== "web") {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              }
            }
          }
        }

        // Remove off-screen pipes
        newPipes = newPipes.filter((pipe) => pipe.x > -PIPE_WIDTH);

        // Add new pipe
        if (newPipes.length === 0 || newPipes[newPipes.length - 1].x < screenWidth - 300) {
          newPipes.push({
            x: screenWidth,
            gapY: Math.random() * (screenHeight - PIPE_GAP - 200) + 100,
            scored: false,
          });
        }

        return newPipes;
      });
    }, 1000 / 60);

    return () => {
      if (gameLoopRef.current) {
        clearInterval(gameLoopRef.current);
      }
    };
  }, [gameStarted, gameOver, screenHeight, screenWidth]);

  const playerAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: playerY.value },
      { rotate: `${playerRotation.value}deg` },
    ],
  }));

  return (
    <Pressable
      onPress={jump}
      style={{
        flex: 1,
        backgroundColor: AC.systemCyan,
      }}
    >
      {/* Sky gradient */}
      <View
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          experimental_backgroundImage: "linear-gradient(180deg, #87CEEB 0%, #E0F6FF 100%)",
        }}
      />

      {/* Score */}
      <View
        style={{
          position: "absolute",
          top: 60,
          left: 0,
          right: 0,
          alignItems: "center",
          zIndex: 1000,
        }}
      >
        <Text
          style={{
            fontSize: 72,
            fontWeight: "900",
            color: "white",
            fontVariant: ["tabular-nums"],
            textShadowColor: "rgba(0, 0, 0, 0.3)",
            textShadowOffset: { width: 0, height: 4 },
            textShadowRadius: 8,
          }}
        >
          {score}
        </Text>
      </View>

      {/* Pipes */}
      {pipes.map((pipe, index) => (
        <View key={index}>
          {/* Top pipe */}
          <View
            style={{
              position: "absolute",
              left: pipe.x,
              top: 0,
              width: PIPE_WIDTH,
              height: pipe.gapY,
              backgroundColor: "#4CAF50",
              borderWidth: 3,
              borderColor: "#2E7D32",
              borderRadius: 8,
              borderCurve: "continuous",
            }}
          >
            <View
              style={{
                position: "absolute",
                bottom: -10,
                left: -5,
                right: -5,
                height: 30,
                backgroundColor: "#4CAF50",
                borderWidth: 3,
                borderColor: "#2E7D32",
                borderRadius: 4,
                borderCurve: "continuous",
              }}
            />
          </View>

          {/* Bottom pipe */}
          <View
            style={{
              position: "absolute",
              left: pipe.x,
              top: pipe.gapY + PIPE_GAP,
              width: PIPE_WIDTH,
              height: screenHeight - (pipe.gapY + PIPE_GAP),
              backgroundColor: "#4CAF50",
              borderWidth: 3,
              borderColor: "#2E7D32",
              borderRadius: 8,
              borderCurve: "continuous",
            }}
          >
            <View
              style={{
                position: "absolute",
                top: -10,
                left: -5,
                right: -5,
                height: 30,
                backgroundColor: "#4CAF50",
                borderWidth: 3,
                borderColor: "#2E7D32",
                borderRadius: 4,
                borderCurve: "continuous",
              }}
            />
          </View>
        </View>
      ))}

      {/* Player - Elon Musk Head */}
      <Animated.View
        style={[
          {
            position: "absolute",
            left: 50,
            width: PLAYER_SIZE,
            height: PLAYER_SIZE,
          },
          playerAnimatedStyle,
        ]}
      >
        <View
          style={{
            width: PLAYER_SIZE,
            height: PLAYER_SIZE,
            borderRadius: PLAYER_SIZE / 2,
            backgroundColor: "#FDB813",
            borderWidth: 3,
            borderColor: "#D4A017",
            justifyContent: "center",
            alignItems: "center",
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.3,
            shadowRadius: 5,
          }}
        >
          <Text style={{ fontSize: 30 }}>🚀</Text>
        </View>
      </Animated.View>

      {/* Start/Game Over Screen */}
      {(!gameStarted || gameOver) && (
        <View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: "rgba(0, 0, 0, 0.5)",
          }}
        >
          <View
            style={{
              backgroundColor: "white",
              borderRadius: 24,
              borderCurve: "continuous",
              padding: 32,
              alignItems: "center",
              gap: 16,
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: 0.3,
              shadowRadius: 16,
              minWidth: 300,
            }}
          >
            {gameOver ? (
              <>
                <Text style={{ fontSize: 48, fontWeight: "bold", color: AC.systemRed }}>
                  Game Over!
                </Text>
                <Text style={{ fontSize: 32, fontWeight: "600", color: AC.label }}>
                  Score: {score}
                </Text>
                <Pressable
                  onPress={resetGame}
                  style={{
                    backgroundColor: AC.systemBlue,
                    paddingHorizontal: 32,
                    paddingVertical: 16,
                    borderRadius: 16,
                    borderCurve: "continuous",
                    marginTop: 8,
                  }}
                >
                  <Text style={{ fontSize: 20, fontWeight: "600", color: "white" }}>
                    Play Again
                  </Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text style={{ fontSize: 48, fontWeight: "bold", color: AC.label }}>
                  Flappy Elon
                </Text>
                <Text style={{ fontSize: 18, color: AC.secondaryLabel, textAlign: "center" }}>
                  Tap anywhere to make Elon fly!
                </Text>
                <View style={{ marginTop: 16 }}>
                  <Text style={{ fontSize: 64 }}>🚀</Text>
                </View>
                <Text
                  style={{
                    fontSize: 16,
                    color: AC.tertiaryLabel,
                    textAlign: "center",
                    marginTop: 8,
                  }}
                >
                  Tap to start
                </Text>
              </>
            )}
          </View>
        </View>
      )}
    </Pressable>
  );
}
