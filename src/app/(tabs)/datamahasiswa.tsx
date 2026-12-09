import { FontAwesome6 } from '@react-native-vector-icons/fontawesome6';
import { SectionList, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

const DATA = [
    {
        "title": "Asisten",
        "data": ["Asbil", "Budi", "Charlie", "David"]
    },
    {
        "title": "Mahasiswa Kelas A",
        "data": ["Cindy", "Dina", "Evi", "Fani", "Gina",
            "Hani", "Ika", "Jeni", "Kiko"]
    },
    {
        "title": "Mahasiswa Kelas B",
        "data": ["Dono", "Kasino", "Indro", "Toto", "Joko",
            "Budi", "Charlie", "David", "Eko"]
    }
];

const App = () => (
    <SafeAreaProvider>
        <SafeAreaView style={styles.container} edges={['top']}>
            <SectionList
                sections={DATA}
                keyExtractor={(item, index) => item + index}
                renderItem={({ item }) => (
                    <View style={styles.item}>
                        <Text style={styles.title}><FontAwesome6 name="user" size={15} />{item}</Text>
                    </View>
                )}
                renderSectionHeader={({ section: { title } }) => (
                    <Text style={styles.header}>{title}</Text>
                )}
            />
        </SafeAreaView>
    </SafeAreaProvider>
);

const styles = StyleSheet.create({
    container: {
        flex: 1,
        paddingTop: StatusBar.currentHeight,
        marginHorizontal: 16,
    },
    item: {
        backgroundColor: '#d0e0ef',
        padding: 5,
        marginVertical: 5,
    },
    header: {
        fontSize: 30,
        backgroundColor: '#9fd8f0',
        padding: 8,
        marginVertical: 8,
    },
    title: {
        fontSize: 24,
    },
});

export default App;