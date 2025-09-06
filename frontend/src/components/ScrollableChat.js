// src/components/ScrollableChat.js
import React, { useState, useRef, useEffect } from "react";
import { VStack, Box, Text, HStack, IconButton, Tooltip } from "@chakra-ui/react";
import ReactMarkdown from "react-markdown";
import { FaTrash, FaEdit, FaForward } from "react-icons/fa";
import ReactionPicker from "./ReactionPicker";

// -------------------- MESSAGE BUBBLE --------------------
const MessageBubble = ({ msg, user, onReact, onDelete, onEdit, onForward }) => {
  const [showReactions, setShowReactions] = useState(false);
  const pressTimer = useRef(null);
  const bubbleRef = useRef(null);

  const isOwnMessage = msg.sender._id === user._id;

  // -------------------- CLICK OUTSIDE HANDLER --------------------
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (bubbleRef.current && !bubbleRef.current.contains(e.target)) {
        setShowReactions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleTouchStart = () => {
    pressTimer.current = setTimeout(() => setShowReactions(true), 500);
  };
  const handleTouchEnd = () => clearTimeout(pressTimer.current);
  const handleContextMenu = (e) => {
    e.preventDefault();
    setShowReactions(true);
  };

  const handleReactionSelect = (emoji) => {
    setShowReactions(false);
    if (onReact) onReact(msg._id, emoji);
  };

  const handleExistingReactionClick = (emoji) => {
    if (onReact) onReact(msg._id, emoji);
  };

  const bubbleBg = isOwnMessage ? "yellow.400" : "gray.800";
  const textColor = isOwnMessage ? "black" : "yellow.50";

  return (
    <VStack align={isOwnMessage ? "flex-end" : "flex-start"} spacing={1} position="relative">
      <Box
        ref={bubbleRef}
        bg={bubbleBg}
        color={textColor}
        p={3}
        borderRadius="2xl"
        maxW={["80%", "70%"]}
        onContextMenu={handleContextMenu}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        position="relative"
      >
        <Text fontWeight="bold" mb={1} fontSize="sm">{msg.sender.name}</Text>
        <ReactMarkdown>{msg.content}</ReactMarkdown>

        {/* ----------------- READ RECEIPTS ----------------- */}
        {isOwnMessage && (
          <Box position="absolute" bottom="4px" right="8px" fontSize="sm">
            {msg.deliveryStatus === "sent" && <Text color="gray.800">✓</Text>}
            {msg.deliveryStatus === "delivered" && <Text color="yellow.400">✓✓</Text>}
            {msg.deliveryStatus === "seen" && <Text color="blue.400">✓✓</Text>}
          </Box>
        )}

        {/* Reaction Picker */}
        {showReactions && (
          <ReactionPicker
            onSelect={handleReactionSelect}
            userReactions={msg.reactions?.filter((r) => r.user._id === user._id)}
          />
        )}

        {/* Display reactions */}
        {Array.isArray(msg.reactions) && msg.reactions.length > 0 && (
          <HStack spacing={1} mt={1} wrap="wrap">
            {msg.reactions.map((r, i) => (
              <Text
                key={i}
                fontSize="sm"
                color={r.user._id === user._id ? "yellow.400" : "white"}
                cursor="pointer"
                onClick={() => handleExistingReactionClick(r.emoji)}
              >
                {r.emoji} {r.count > 1 ? r.count : ""}
              </Text>
            ))}
          </HStack>
        )}
      </Box>

      {/* Edit/Delete/Forward */}
      {isOwnMessage && (
        <HStack spacing={1}>
          <Tooltip label="Edit" placement="top">
            <IconButton
              size="xs"
              icon={<FaEdit />}
              onClick={() => onEdit(msg)}
              aria-label="Edit"
              bg="yellow.300"
              _hover={{ bg: "yellow.500" }}
            />
          </Tooltip>
          <Tooltip label="Delete" placement="top">
            <IconButton
              size="xs"
              icon={<FaTrash />}
              onClick={() => onDelete(msg._id)}
              aria-label="Delete"
              bg="red.500"
              _hover={{ bg: "red.700" }}
            />
          </Tooltip>
          <Tooltip label="Forward" placement="top">
            <IconButton
              size="xs"
              icon={<FaForward />}
              onClick={() => onForward(msg)}
              aria-label="Forward"
              bg="yellow.300"
              _hover={{ bg: "yellow.500" }}
            />
          </Tooltip>
        </HStack>
      )}
    </VStack>
  );
};

// -------------------- SCROLLABLE CHAT --------------------
const ScrollableChat = ({ messages, setMessages, user, onDelete, onEdit, onForward }) => {
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleReact = async (messageId, emoji) => {
    if (!emoji) return;

    try {
      const token = user.token;
      const res = await fetch(`http://localhost:5000/api/message/${messageId}/reaction`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ emoji }),
      });

      if (!res.ok) return console.error("Server error:", res.statusText);

      const updatedMessage = await res.json();

      if (setMessages) {
        setMessages((prev) =>
          prev.map((msg) => (msg._id === messageId ? updatedMessage : msg))
        );
      }
    } catch (err) {
      console.error("Failed to react to message:", err);
    }
  };

  return (
    <VStack spacing={3} align="stretch" overflowY="auto" flex="1" p={2}>
      {messages.map((msg) => (
        <MessageBubble
          key={msg._id}
          msg={msg}
          user={user}
          onReact={handleReact}
          onDelete={onDelete}
          onEdit={onEdit}
          onForward={onForward}
        />
      ))}
      <div ref={messagesEndRef} />
    </VStack>
  );
};

export default ScrollableChat;
