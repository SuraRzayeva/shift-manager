import { StatusBar } from 'expo-status-bar'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
const VS = '︎'
const rows: [string, string][] = [
  ['sun plain', '☀'], ['sun VS15', '☀' + VS],
  ['moon plain', '☾'], ['moon VS15', '☾' + VS],
  ['clock 23F1', '⏱' + VS], ['clock 25F7', '◷'], ['clock 1F550', 'ὕ0'],
  ['phone 260E', '☎' + VS], ['tel 2706', '✆'],
  ['warn 26A0', '⚠' + VS], ['tri 25B2', '▲'], ['excl 2757', '❗'],
  ['check 2713', '✓'], ['check 2714', '✔'], ['star 2605', '★'],
  ['cross 2715', '✕'], ['cross 2716', '✖'], ['ballot 2717', '✗'],
  ['people 1F465', '὆5'], ['bust 1F464', '὆4'], ['diamond 2756', '❖'],
  ['dot 25CF', '●'], ['ring 25CB', '○'], ['half 25D0', '◐'],
  ['cal 1F4C5', 'Ὄ5'], ['grid 229E', '⊞'], ['dash 2013', '–'],
  ['bell 1F514', 'ὑ4'], ['hourglass 231B', '⌛' + VS],
]
export default function App() {
  return (
    <>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.body}>
        {rows.map(([name, g]) => (
          <View key={name} style={styles.row}>
            <Text style={styles.glyph}>{g}</Text>
            <Text style={styles.name}>{name}</Text>
          </View>
        ))}
      </ScrollView>
    </>
  )
}
const styles = StyleSheet.create({
  body: { padding: 24, paddingTop: 70, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  glyph: { fontSize: 26, width: 44, color: '#0F141B' },
  name: { fontSize: 15, color: '#828C9F' },
})
