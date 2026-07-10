import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
// Importa o inicializador do banco que acabamos de criar
import { databaseInit } from '../database/databaseInit'; 

export default function Layout() {
  
  useEffect(() => {
    // Inicializa o SQLite assim que o aplicativo é carregado no celular
    databaseInit();
  }, []);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="finance" />
      <Stack.Screen name="achievements" />
      <Stack.Screen name="prospects" />
      <Stack.Screen name="report" />
      <Stack.Screen name="settings" />
    </Stack>
  );
}