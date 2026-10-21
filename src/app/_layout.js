import React, { useEffect } from 'react';
import { Stack, useRouter } from 'expo-router';
import * as SQLite from 'expo-sqlite';
import { databaseInit } from '../database/databaseInit';
import { View } from 'react-native';

const db = SQLite.openDatabaseSync('elitesales.db');

export default function Layout() {
  const router = useRouter();

  useEffect(() => {
    const prepararAplicativo = async () => {
      try {
        databaseInit();
        
        const configRes = await db.getAllAsync("SELECT nome_usuario FROM configuracoes LIMIT 1");
        
        if (configRes.length > 0 && configRes[0].nome_usuario === 'Consultor Elite') {
          router.replace('/onboarding');
        }
      } catch (error) {
        console.error("Erro na inicialização:", error);
      }
    };

    prepararAplicativo();
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: '#0F172A' }}>
      <Stack 
        screenOptions={{ 
          headerShown: false,
          contentStyle: { backgroundColor: '#0F172A' },
          animation: 'slide_from_right',
        }}
      />
    </View>
  );
}