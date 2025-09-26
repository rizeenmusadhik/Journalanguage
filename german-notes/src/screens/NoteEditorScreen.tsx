import React, { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { Appbar, Button, Chip, HelperText, TextInput, ActivityIndicator, Portal, Modal, List } from 'react-native-paper';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { getNotes, Note, upsertNote } from '../storage/notesStorage';
import { parseCommand } from '../utils/commandParser';
import { getWordSuggestions, translateWord, WordSuggestion } from '../services/gemini';
import 'react-native-get-random-values';
import { v4 as uuidv4 } from 'uuid';

export default function NoteEditorScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<RouteProp<any>>();
  const noteId = (route.params as any)?.id as string | undefined;

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [options, setOptions] = useState<WordSuggestion[]>([]);
  const isNew = noteId === 'new' || !noteId;

  useEffect(() => {
    (async () => {
      if (!isNew && noteId) {
        const notes = await getNotes();
        const n = notes.find(x => x.id === noteId);
        if (n) {
          setTitle(n.title);
          setContent(n.content);
        }
      }
    })();
  }, [isNew, noteId]);

  const handleSave = async () => {
    const id = isNew ? uuidv4() : (noteId as string);
    const note: Note = {
      id,
      title: title.trim() || 'Untitled',
      content,
      updatedAt: Date.now(),
    };
    await upsertNote(note);
    navigation.goBack();
  };

  const commandWord = useMemo(() => parseCommand(content), [content]);

  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const inflightWordRef = useRef<string | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!commandWord) {
      setSuggestion(null);
      setOptions([]);
      setError(null);
      setLoading(false);
      setModalVisible(false);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      if (inflightWordRef.current === commandWord) return;
      inflightWordRef.current = commandWord;
      try {
        setLoading(true);
        setError(null);
        // Prefer structured suggestions; fallback to single translation
        const opts = await getWordSuggestions(commandWord);
        if (opts.length > 0) {
          setOptions(opts);
          setModalVisible(true);
          setSuggestion(null);
        } else {
          const res = await translateWord(commandWord);
          setSuggestion(res);
          setOptions([]);
          setModalVisible(true);
        }
      } catch (e: any) {
        setSuggestion(null);
        setOptions([]);
        setError(String(e?.message || e));
      } finally {
        setLoading(false);
        inflightWordRef.current = null;
      }
    }, 400);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [commandWord]);

  const replaceCommandWith = (replacement: string) => {
    const cleaned = content.replace(/\/?word\s+[^\n\r]+/i, '').trim();
    const sep = cleaned.length > 0 ? '\n' : '';
    setContent(`${cleaned}${sep}${replacement}`);
  };

  const insertSelected = (word: string) => {
    replaceCommandWith(word);
    setModalVisible(false);
    setSuggestion(null);
    setOptions([]);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.select({ ios: 'padding', android: undefined })}>
      <Appbar.Header>
        <Appbar.Action icon="arrow-left" onPress={() => navigation.goBack()} />
        <Appbar.Content title={isNew ? 'New Note' : 'Edit Note'} />
        <Appbar.Action icon="content-save" onPress={handleSave} />
      </Appbar.Header>
      <View style={{ flex: 1, padding: 16, gap: 12 }}>
        <TextInput
          label="Title"
          value={title}
          onChangeText={setTitle}
        />
        <TextInput
          label="Content"
          value={content}
          onChangeText={setContent}
          multiline
          numberOfLines={10}
          style={{ flex: 1 }}
        />
        {!!error && (
          <HelperText type="error" visible>
            {error}
          </HelperText>
        )}
        <Button mode="contained" onPress={handleSave}>Save</Button>
      </View>
      <Portal>
        <Modal visible={modalVisible} onDismiss={() => setModalVisible(false)} contentContainerStyle={{ backgroundColor: 'white', margin: 12, borderRadius: 12, maxHeight: '60%' }}>
          <View style={{ padding: 12, gap: 8 }}>
            {loading && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ActivityIndicator />
                <HelperText type="info" visible>Looking up “{commandWord}”…</HelperText>
              </View>
            )}
            {!loading && options.length > 0 && (
              <View>
                <HelperText type="info" visible>Select a suggestion to insert</HelperText>
                {options.map((opt, idx) => (
                  <List.Item
                    key={`${opt.word}-${idx}`}
                    title={opt.word}
                    description={opt.definition || opt.example}
                    onPress={() => insertSelected(opt.word)}
                    right={() => <Chip onPress={() => insertSelected(opt.word)}>Insert</Chip>}
                  />
                ))}
              </View>
            )}
            {!loading && !!suggestion && options.length === 0 && (
              <View style={{ gap: 8 }}>
                <HelperText type="info" visible>
                  Suggestion: {suggestion}
                </HelperText>
                <Chip icon="check" onPress={() => insertSelected(suggestion)}>Insert</Chip>
              </View>
            )}
          </View>
        </Modal>
      </Portal>
    </KeyboardAvoidingView>
  );
}
