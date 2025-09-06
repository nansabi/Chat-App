import React from "react";
import { Box, Text, Avatar, HStack, IconButton } from "@chakra-ui/react";
import { FaEdit, FaTrash, FaShare } from "react-icons/fa";
import ReactMarkdown from "react-markdown";

const MessageBubble = ({ msg, user, onReact, handleDeleteMessage, setEditingMessage, setNewMessage, onForwardOpen, setForwardingMessage, incomingMsgBg, replyBg, headerTextColor }) => {
  const isOwnMessage = msg.sender._id === user._id;

  return (
    <Box display="flex" flexDirection={isOwnMessage ? "row-reverse" : "row"} mb={3} maxW="100%" alignItems="flex-start" position="relative">
      {!isOwnMessage && (
        <Avatar
          src={msg.sender.pic || undefined}
          name={msg.sender.name}
          size="sm"
          mr={2}
          mt={1}
        />
      )}

      <Box
        bg={isOwnMessage ? "yellow.100" : incomingMsgBg}
        p={3}
        borderRadius="2xl"
        boxShadow="md"
        _hover={{
          transform: "translateY(-2px)",
          boxShadow: "0 4px 15px rgba(255, 223, 0, 0.3)",
        }}
        wordBreak="break-word"
        maxW="70%"
        position="relative"
      >
        {/* Reply Preview */}
        {msg.replyTo && (
          <Box bg={replyBg} p={1} borderRadius="sm" mb={1} fontSize="xs">
            Replying: {msg.replyTo.content.substring(0, 50)}
          </Box>
        )}

        {/* Sender */}
        <Text fontSize="sm" fontWeight="bold" color={headerTextColor} mb={1}>
          {msg.sender.name}
        </Text>

        {/* Media */}
        {msg.media?.map((m, idx) => {
          if (m.type === "image") return <img key={idx} src={m.url} alt="image" style={{ maxWidth: "100%", borderRadius: "15px", marginBottom: "5px" }} loading="lazy" />;
          if (m.type === "video") return <video key={idx} controls style={{ maxWidth: "100%", borderRadius: "15px", marginBottom: "5px" }}><source src={m.url} type="video/mp4" /></video>;
          if (m.type === "audio") return <audio key={idx} controls style={{ width: "100%", marginBottom: "5px" }}><source src={m.url} type="audio/mpeg" /></audio>;
          return <a key={idx} href={m.url} target="_blank" rel="noopener noreferrer">{m.url.split("/").pop()}</a>;
        })}

        {/* Message Content */}
        <ReactMarkdown>{msg.content}</ReactMarkdown>

        {/* Actions */}
        {isOwnMessage && (
          <HStack spacing={2} mt={1}>
            <IconButton size="xs" aria-label="Edit" icon={<FaEdit />} onClick={() => { setEditingMessage(msg); setNewMessage(msg.content); }} />
            <IconButton size="xs" aria-label="Delete" icon={<FaTrash />} onClick={() => handleDeleteMessage(msg._id)} />
            <IconButton size="xs" aria-label="Forward" icon={<FaShare />} onClick={() => { setForwardingMessage(msg); onForwardOpen(); }} />
          </HStack>
        )}

        {/* Read Status */}
        {isOwnMessage && (
          <Text fontSize="xs" color="green.600" position="absolute" bottom="3px" right="5px">
            {msg.readBy?.length > 1 ? "✓✓" : "✓"}
          </Text>
        )}
      </Box>
    </Box>
  );
};

export default MessageBubble;
