import React, { useEffect, useState } from 'react';
import { View, FlatList, RefreshControl } from 'react-native';
import { Appbar, FAB, List } from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { deleteNote, getNotes, Note } from '../storage/notesStorage';

export default function NotesListScreen() {
  const navigation = useNavigation<any>();
  const [notes, setNotes] = useState<Note[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    setRefreshing(true);
    const ns = await getNotes();
    setNotes(ns);
    setRefreshing(false);
  };

  useEffect(() => {
    const unsub = navigation.addListener('focus', load);
    return unsub;
  }, [navigation]);

  return (
    <View style={{ flex: 1 }}>
      <Appbar.Header>
        <Appbar.Content title="German Notes" />
      </Appbar.Header>
      <FlatList
        data={notes}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
        renderItem={({ item }) => (
          <List.Item
            title={item.title || 'Untitled'}
            description={new Date(item.updatedAt).toLocaleString()}
            onPress={() => navigation.navigate('Edit', { id: item.id })}
            onLongPress={async () => {
              await deleteNote(item.id);
              await load();
            }}
          />
        )}
      />
      <FAB
        icon="plus"
        style={{ position: 'absolute', right: 16, bottom: 16 }}
        onPress={() => navigation.navigate('Edit', { id: 'new' })}
      />
    </View>
  );
}
