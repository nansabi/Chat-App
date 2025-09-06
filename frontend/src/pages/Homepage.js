import React, { useState } from 'react';
import {
  Box,
  Button,
  Input,
  VStack,
  Heading,
  Text,
  useToast,
} from '@chakra-ui/react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import chatBg from '../assets/chat-bg.mp4'; // 🎥 background video

const Homepage = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const toast = useToast();
  const navigate = useNavigate();

  const API_URL = 'http://localhost:5000/api/user';

  const handleLogin = async () => {
    if (!email || !password) {
      toast({
        title: 'Missing Fields',
        description: 'Please enter both email and password',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }
    try {
      const { data } = await axios.post(`${API_URL}/login`, { email, password });
      localStorage.setItem('userInfo', JSON.stringify(data));
      toast({
        title: 'Login Successful',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });
      navigate('/chats');
    } catch (error) {
      toast({
        title: 'Login Failed',
        description: error.response?.data?.message || 'Invalid credentials',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleSignup = async () => {
    if (!name || !email || !password) {
      toast({
        title: 'Missing Fields',
        description: 'Please enter name, email and password',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }
    try {
      const { data } = await axios.post(`${API_URL}/register`, {
        name,
        email,
        password,
      });
      localStorage.setItem('userInfo', JSON.stringify(data));
      toast({
        title: 'Signup Successful',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });
      navigate('/chats');
    } catch (error) {
      toast({
        title: 'Signup Failed',
        description:
          error.response?.data?.message || 'Something went wrong',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  return (
    <Box position="relative" minH="100vh" overflow="hidden">
      {/* 🎥 Video Background */}
      <video
        autoPlay
        loop
        muted
        playsInline
        style={{
          position: 'absolute',
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          top: 0,
          left: 0,
          zIndex: -2,
        }}
      >
        <source src={chatBg} type="video/mp4" />
      </video>

      {/* Dark Overlay for Readability */}
      <Box
        position="absolute"
        top={0}
        left={0}
        w="100%"
        h="100%"
        bg="rgba(0, 0, 0, 0.4)"
        zIndex={-1}
      />

      {/* Login/Signup Form */}
      <Box
        display="flex"
        justifyContent="center"
        alignItems="center"
        minH="100vh"
        px={4}
      >
        <VStack
          spacing={5}
          bg="rgba(255, 255, 255, 0.08)" // transparent glass effect
          p={10}
          borderRadius="2xl"
          boxShadow="0 0 50px rgba(255, 223, 88, 0.4)" // yellow glow
          backdropFilter="blur(20px)"
          border="1px solid rgba(255, 255, 255, 0.2)"
          w={{ base: '100%', sm: '400px' }}
          color="yellow.100"
        >
          <Heading
            fontSize="4xl"
            color="yellow.300"
            fontWeight="bold"
            textShadow="2px 2px 6px rgba(0,0,0,0.4)"
          >
            Chatt-App
          </Heading>

          <Text fontSize="lg" color="yellow.200" mb={2}>
            {isLogin ? 'Login to Chatt-App' : 'Sign up for Chatt-App'}
          </Text>

          {!isLogin && (
            <Input
              placeholder="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              bg="rgba(255, 255, 255, 0.15)"
              _placeholder={{ color: 'yellow.300' }}
              color="yellow.100"
              borderColor="yellow.400"
              focusBorderColor="yellow.300"
            />
          )}

          <Input
            placeholder="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            bg="rgba(255, 255, 255, 0.1)"
            _placeholder={{ color: 'yellow.300' }}
            color="yellow.50"
            borderColor="yellow.400"
            focusBorderColor="yellow.300"
          />

          <Input
            placeholder="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            bg="rgba(255, 255, 255, 0.15)"
            _placeholder={{ color: 'yellow.300' }}
            color="yellow.100"
            borderColor="yellow.400"
            focusBorderColor="yellow.300"
          />

          <Button
            bg="yellow.400"
            color="black"
            fontWeight="bold"
            _hover={{
              bg: 'yellow.300',
              boxShadow: '0 0 20px rgba(255, 223, 88, 0.7)',
              transform: 'scale(1.05)',
            }}
            transition="all 0.2s ease-in-out"
            w="full"
            onClick={isLogin ? handleLogin : handleSignup}
          >
            {isLogin ? 'Login' : 'Sign Up'}
          </Button>

          <Text
            cursor="pointer"
            fontSize="sm"
            color="yellow.200"
            _hover={{ textDecoration: 'underline', color: 'yellow.100' }}
            onClick={() => setIsLogin(!isLogin)}
          >
            {isLogin
              ? "Don't have an account? Sign up"
              : 'Already have an account? Log in'}
          </Text>
        </VStack>
      </Box>
    </Box>
  );
};

export default Homepage;
