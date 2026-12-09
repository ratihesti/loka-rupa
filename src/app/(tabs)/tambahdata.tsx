import { useState } from 'react';
import { Button, StyleSheet, Text, TextInput } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

const TextInputExample = () => {
    const [text, onChangeText] = useState('Useless Text');
    const [number, onChangeNumber] = useState('');

    return (
        <SafeAreaProvider>
            <SafeAreaView>
                <Text style={styles.labelinput}>Grup</Text>
                <TextInput
                    style={styles.input}
                    onChangeText={onChangeText}
                    placeholder="Isikan grup"
                />
                <Text style={styles.labelinput}>Nama</Text>
                <TextInput
                    style={styles.input}
                    onChangeText={onChangeNumber}
                    placeholder="Isikan nama"
                />

                <Button title="Submit"  />
            </SafeAreaView>
        </SafeAreaProvider>
    );
};

const styles = StyleSheet.create({
    input: {
        height: 40,
        margin: 12,
        borderWidth: 1,
        padding: 10,
    },
    labelinput: {
        fontSize: 20,
        fontWeight: 'bold',
        marginLeft: 12,
        marginTop: 12,
    },
    button: {
        margin: 12,
    }
});

export default TextInputExample;