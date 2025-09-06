// src/components/ReactionPicker.js
import React from "react";
import { Box, Wrap, WrapItem, Text } from "@chakra-ui/react";

const EMOJIS = [
  "👍", "❤️", "😂", "😮", "😢", "😡",
  "👏", "🙏", "🎉", "💯", "🔥", "💖",
  "😎", "🤔", "🥳"
];

const ReactionPicker = ({ onSelect, userReactions = [], position = "top" }) => {
  const isTop = position === "top";

  // Check if current user has already reacted with this emoji
  const isActive = (emoji) => userReactions.some((r) => r.emoji === emoji);

  return (
    <Box
      position="absolute"
      bottom={isTop ? "100%" : undefined}
      top={isTop ? undefined : "100%"}
      left="50%"
      transform="translateX(-50%)"
      bg="gray.800"
      p={3}
      borderRadius="lg"
      boxShadow="xl"
      zIndex={50}
      minW="240px"
      maxW="320px"
    >
      <Wrap spacing={2} justify="center">
        {EMOJIS.map((emoji) => {
          const active = isActive(emoji);
          return (
            <WrapItem key={emoji}>
              <Text
                fontSize="xl"
                cursor="pointer"
                px={2}
                py={1}
                borderRadius="md"
                transition="all 0.2s ease-in-out"
                _hover={{ transform: "scale(1.3)", bg: "gray.700" }}
                color={active ? "yellow.300" : "white"}
                fontWeight={active ? "bold" : "normal"}
                onClick={() => onSelect(emoji)}
                userSelect="none"
              >
                {emoji}
              </Text>
            </WrapItem>
          );
        })}
      </Wrap>
    </Box>
  );
};

export default ReactionPicker;
